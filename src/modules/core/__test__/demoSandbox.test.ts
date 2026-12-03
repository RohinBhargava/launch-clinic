import { ForeignKeyConstraintViolationException } from '@mikro-orm/core';
import type { EntityManager, EntityMetadata } from '@mikro-orm/core';
import {
  isAuditEntity,
  keepInDemoSink,
  purgeRows,
  SANDBOX_AI_ALLOWANCE,
  sandboxOfSession,
  takeSandboxAiAllowance
} from '../demo';

// The two rules the sandbox sweep must never break: audit rows are never
// deleted, and nothing leaves a locked demo by email or text.

type Meta = Partial<EntityMetadata> & { className: string };
const meta = (
  className: string,
  properties: string[],
  extra: Partial<Meta> = {}
) =>
  ({
    className,
    tableName: className.toLowerCase(),
    class: { name: className },
    properties: Object.fromEntries(properties.map((name) => [name, {}])),
    triggers: [],
    ...extra
  }) as unknown as EntityMetadata;

function fakeEntityManager(
  metas: EntityMetadata[],
  refuseFirst: string[] = []
) {
  const deletes: { entity: string; where: Record<string, unknown> }[] = [];
  const refused = new Set<string>();
  const em = {
    getMetadata: () => ({
      getAll: () => new Map(metas.map((m) => [m.class, m]))
    }),
    fork: () => em,
    nativeDelete: async (
      entity: { name: string },
      where: Record<string, unknown>
    ) => {
      // A foreign key refuses the first delete of these, as if a child row still pointed at them.
      if (refuseFirst.includes(entity.name) && !refused.has(entity.name)) {
        refused.add(entity.name);
        throw new ForeignKeyConstraintViolationException(
          new Error('fk') as never
        );
      }
      deletes.push({ entity: entity.name, where });
      return 1;
    }
  };
  return { em: em as unknown as EntityManager, deletes };
}

describe('sandbox purge', () => {
  it('treats audit trails as append-only, by name or by their delete-refusing trigger', () => {
    expect(isAuditEntity(meta('PhiAuditEvent', ['organizationId']))).toBe(true);
    expect(
      isAuditEntity(meta('PersonalDataAuditEvent', ['organizationId']))
    ).toBe(true);
    expect(
      isAuditEntity(
        meta('AccessRecord', ['organizationId'], {
          triggers: [
            {
              name: 'append_only',
              timing: 'before',
              events: ['update', 'delete']
            }
          ] as never
        })
      )
    ).toBe(true);
    expect(isAuditEntity(meta('Patient', ['organizationId']))).toBe(false);
  });

  it('deletes every clinic table, never an audit table, retrying what a foreign key refused', async () => {
    const { em, deletes } = fakeEntityManager(
      [
        meta('Patient', ['id', 'organizationId']),
        meta('Visit', ['id', 'organizationId']),
        meta('PhiAuditEvent', ['id', 'organizationId']),
        meta('FeeSchedule', ['id'])
      ],
      ['Patient']
    );
    // Every delete goes through a manager bound to its clinic.
    const boundTo: string[] = [];
    const counts = await purgeRows(
      {
        forTenant: (organizationId) => {
          boundTo.push(organizationId);
          return em;
        }
      },
      [{ property: 'organizationId', values: ['org-1', 'org-2'], tenant: true }]
    );
    expect(counts).toEqual({ patient: 2, visit: 2 });
    expect(new Set(boundTo)).toEqual(new Set(['org-1', 'org-2']));
    expect(deletes.map((d) => d.entity)).not.toContain('PhiAuditEvent');
    expect(deletes.map((d) => d.entity)).not.toContain('FeeSchedule');
    expect(deletes.filter((d) => d.entity === 'Patient')).toHaveLength(2);
  });

  it('refuses to delete rows outside a clinic without a manager the service bound', async () => {
    const { em } = fakeEntityManager([meta('Cart', ['id', 'customerId'])]);
    await expect(
      purgeRows({ forTenant: () => em }, [
        { property: 'customerId', values: ['user-1'] }
      ])
    ).rejects.toThrow(/shared entity manager/);
  });
});

describe('demo sink', () => {
  const realEmail = () => ({
    sent: [] as unknown[],
    async send(request: unknown) {
      this.sent.push(request);
      return { messageId: 'gateway-1' };
    }
  });

  it('keeps every message on a locked demo and says it was sent', async () => {
    const logs: unknown[] = [];
    const client = realEmail();
    const sink = keepInDemoSink(client, {
      channel: 'email',
      enabled: true,
      log: (_message, meta) => logs.push(meta)
    });
    const result = await sink.send({
      to: 'juniper.fakewell@example.com',
      subject: 'Your visit',
      text: 'See you tomorrow',
      tags: { kind: 'visit-reminder' }
    } as never);
    expect(result.messageId).toMatch(/^demo-sink-/);
    expect(client.sent).toEqual([]);
    // The log names the channel and kind, never the address or the text.
    expect(JSON.stringify(logs)).not.toContain('juniper');
    expect(logs).toEqual([
      expect.objectContaining({ channel: 'email', kind: 'visit-reminder' })
    ]);
  });

  it('leaves the client alone off a locked demo', async () => {
    const client = realEmail();
    expect(
      keepInDemoSink(client, {
        channel: 'email',
        enabled: false,
        log: () => undefined
      })
    ).toBe(client);
  });
});

describe('sandbox AI allowance', () => {
  // The few TtlCache calls RateLimiter makes, in memory.
  const memoryCache = () => {
    const records = new Map<string, unknown>();
    return {
      readRecord: async (key: string) => {
        if (!records.has(key)) throw new Error('missing');
        return { key, value: records.get(key) };
      },
      putRecord: async ({ key, value }: { key: string; value: unknown }) => {
        records.set(key, value);
      }
    } as unknown as import('@forklaunch/core/cache').TtlCache;
  };
  const person = (local: string) => ({
    email: `${local}@sandbox.launch-clinic.example`
  });

  it('finds the sandbox from the sign-in address, the same for all three people', () => {
    expect(sandboxOfSession(person('maple.frontdesk.1a2b3c4d'))).toBe(
      '1a2b3c4d'
    );
    expect(sandboxOfSession(person('floating.nurse.1a2b3c4d'))).toBe(
      '1a2b3c4d'
    );
    expect(
      sandboxOfSession({ email: 'maple.frontdesk@example.com' })
    ).toBeUndefined();
    expect(sandboxOfSession(undefined)).toBeUndefined();
  });

  it('allows a sandbox its assistant turns, then refuses, per sandbox', async () => {
    const cache = memoryCache();
    for (let turn = 0; turn < SANDBOX_AI_ALLOWANCE.assistant; turn++)
      expect(
        (
          await takeSandboxAiAllowance(
            cache,
            person(
              turn % 2 ? 'maple.frontdesk.aaaa1111' : 'floating.nurse.aaaa1111'
            ),
            'assistant'
          )
        ).allowed
      ).toBe(true);
    expect(
      (
        await takeSandboxAiAllowance(
          cache,
          person('harbor.frontdesk.aaaa1111'),
          'assistant'
        )
      ).allowed
    ).toBe(false);
    // Summaries are counted apart, other sandboxes apart, the shared demo not at all.
    expect(
      (
        await takeSandboxAiAllowance(
          cache,
          person('maple.frontdesk.aaaa1111'),
          'summary'
        )
      ).allowed
    ).toBe(true);
    expect(
      (
        await takeSandboxAiAllowance(
          cache,
          person('maple.frontdesk.bbbb2222'),
          'assistant'
        )
      ).allowed
    ).toBe(true);
    for (let turn = 0; turn < 50; turn++)
      expect(
        (
          await takeSandboxAiAllowance(
            cache,
            { email: 'maple.frontdesk@example.com' },
            'assistant'
          )
        ).allowed
      ).toBe(true);
  });
});
