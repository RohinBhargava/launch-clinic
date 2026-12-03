import { ForeignKeyConstraintViolationException } from '@mikro-orm/core';
import type { EntityManager, EntityMetadata } from '@mikro-orm/core';
import {
  isAuditEntity,
  keepInDemoSink,
  purgeRows,
  purgeSandboxAiUsage,
  SANDBOX_AI_ALLOWANCE,
  SANDBOX_AI_ALLOWANCE_UNAVAILABLE,
  SANDBOX_AI_ALLOWANCE_USED,
  sandboxAiRefusal,
  sandboxOfSession,
  sandboxShortId,
  takeSandboxAiAllowance,
  takeSandboxOwnEmail,
  sandboxOwnEmailRefusal,
  SANDBOX_OWN_EMAIL_LIMIT,
  SANDBOX_OWN_EMAIL_USED,
  SANDBOX_OWN_EMAIL_UNAVAILABLE,
  SANDBOX_OWN_EMAIL_OUTSIDE,
  DEMO_OWN_EMAIL_BUSY,
  DEMO_OWN_EMAIL_HOURLY_LIMIT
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
  // The service's database as the allowance sees it: one row per sandbox and
  // use, counted the way the upsert counts. `fail` makes the next N writes
  // throw, the way a connection cut while the service slept does.
  const memoryDatabase = (options: { known?: boolean } = {}) => {
    const counts = new Map<string, number>();
    const state = { fail: 0, writes: 0, deleted: [] as unknown[] };
    const em = {
      config: { get: () => 'public' },
      getConnection: () => ({
        execute: async (_sql: string, params: unknown[]) => {
          state.writes++;
          if (state.fail > 0) {
            state.fail--;
            throw Object.assign(new Error('Connection terminated'), {
              name: 'ConnectionException'
            });
          }
          const [, sandbox, use] = params as string[];
          const key = `${sandbox}:${use}`;
          const count = (counts.get(key) ?? 0) + 1;
          counts.set(key, count);
          return [{ count: String(count) }];
        }
      }),
      getMetadata: () => ({
        getAll: () =>
          new Map(
            options.known === false
              ? []
              : [['DemoSandboxAiUsage', { className: 'DemoSandboxAiUsage' }]]
          )
      }),
      nativeDelete: async (_entity: unknown, where: { sandboxId: string }) => {
        state.deleted.push(where);
        let deleted = 0;
        for (const key of Array.from(counts.keys()))
          if (key.startsWith(`${where.sandboxId}:`)) {
            counts.delete(key);
            deleted++;
          }
        return deleted;
      }
    };
    return { em: em as unknown as EntityManager, counts, state };
  };
  const quietLog = () => {
    const entries: { message: string; meta?: Record<string, unknown> }[] = [];
    return {
      entries,
      error: (message: string, meta?: Record<string, unknown>) =>
        void entries.push({ message, meta })
    };
  };
  const person = (local: string) => ({
    email: `${local}@sandbox.launch-clinic.example`
  });
  const take = (
    db: ReturnType<typeof memoryDatabase>,
    session: unknown,
    use: 'assistant' | 'summary',
    log = quietLog()
  ) => takeSandboxAiAllowance(() => db.em, session, use, log);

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
    expect(sandboxShortId('1a2b3c4d-0000-4000-8000-000000000000')).toBe(
      '1a2b3c4d'
    );
  });

  it('allows a sandbox its assistant turns, then refuses, per sandbox', async () => {
    const db = memoryDatabase();
    for (let turn = 0; turn < SANDBOX_AI_ALLOWANCE.assistant; turn++) {
      const result = await take(
        db,
        person(
          turn % 2 ? 'maple.frontdesk.aaaa1111' : 'floating.nurse.aaaa1111'
        ),
        'assistant'
      );
      expect(result).toMatchObject({
        allowed: true,
        sandbox: 'aaaa1111',
        remaining: SANDBOX_AI_ALLOWANCE.assistant - turn - 1
      });
    }
    const over = await take(
      db,
      person('harbor.frontdesk.aaaa1111'),
      'assistant'
    );
    expect(over).toEqual({
      allowed: false,
      sandbox: 'aaaa1111',
      reason: 'used',
      remaining: 0
    });
    expect(sandboxAiRefusal('used')).toEqual({
      status: 429,
      message: SANDBOX_AI_ALLOWANCE_USED
    });
    // Summaries are counted apart, other sandboxes apart.
    expect(
      (await take(db, person('maple.frontdesk.aaaa1111'), 'summary')).allowed
    ).toBe(true);
    expect(
      (await take(db, person('maple.frontdesk.bbbb2222'), 'assistant')).allowed
    ).toBe(true);
  });

  it('never counts or touches the database for anyone outside a sandbox', async () => {
    const db = memoryDatabase();
    db.state.fail = 1_000;
    for (let turn = 0; turn < 50; turn++)
      expect(
        await take(db, { email: 'maple.frontdesk@example.com' }, 'assistant')
      ).toEqual({ allowed: true });
    expect(await take(db, undefined, 'summary')).toEqual({ allowed: true });
    expect(db.state.writes).toBe(0);
  });

  it('refuses a sandbox request when the use cannot be recorded, and logs only the sandbox', async () => {
    const db = memoryDatabase();
    const log = quietLog();
    db.state.fail = 2;
    const result = await take(
      db,
      person('maple.frontdesk.cccc3333'),
      'summary',
      log
    );
    expect(result).toEqual({
      allowed: false,
      sandbox: 'cccc3333',
      reason: 'unavailable',
      remaining: 0
    });
    expect(sandboxAiRefusal('unavailable')).toEqual({
      status: 503,
      message: SANDBOX_AI_ALLOWANCE_UNAVAILABLE
    });
    expect(log.entries).toHaveLength(1);
    expect(log.entries[0].meta).toEqual({
      sandboxId: 'cccc3333',
      use: 'summary',
      errorType: 'ConnectionException'
    });
    expect(JSON.stringify(log.entries)).not.toContain('@');
    expect(JSON.stringify(log.entries)).not.toContain('Connection terminated');
  });

  it('retries once, for a pooled connection cut while the service slept', async () => {
    const db = memoryDatabase();
    const log = quietLog();
    db.state.fail = 1;
    expect(
      await take(db, person('maple.frontdesk.dddd4444'), 'assistant', log)
    ).toMatchObject({
      allowed: true,
      remaining: SANDBOX_AI_ALLOWANCE.assistant - 1
    });
    expect(log.entries).toHaveLength(0);
  });

  it('refuses when the database answers without a count', async () => {
    const db = memoryDatabase();
    (db.em as unknown as { getConnection: () => unknown }).getConnection =
      () => ({ execute: async () => [] });
    expect(
      await take(db, person('maple.frontdesk.eeee5555'), 'assistant')
    ).toMatchObject({ allowed: false, reason: 'unavailable' });
  });

  it("deletes a sandbox's counts in the sweep, and nothing where the table is unknown", async () => {
    const db = memoryDatabase();
    await take(db, person('maple.frontdesk.ffff6666'), 'assistant');
    await take(db, person('maple.frontdesk.ffff6666'), 'summary');
    await take(db, person('maple.frontdesk.77778888'), 'summary');
    expect(
      await purgeSandboxAiUsage(db.em, 'ffff6666-1111-4000-8000-000000000000')
    ).toEqual({ demo_sandbox_ai_usage: 2 });
    expect([...db.counts.keys()]).toEqual(['77778888:summary']);
    // A purge of a sandbox that never counted anything is harmless.
    expect(
      await purgeSandboxAiUsage(db.em, 'ffff6666-1111-4000-8000-000000000000')
    ).toEqual({ demo_sandbox_ai_usage: 0 });

    const elsewhere = memoryDatabase({ known: false });
    expect(
      await purgeSandboxAiUsage(
        elsewhere.em,
        'ffff6666-1111-4000-8000-000000000000'
      )
    ).toEqual({});
    expect(elsewhere.state.deleted).toHaveLength(0);
  });

  describe("reminders sent to a visitor's own inbox", () => {
    const takeEmail = (
      db: ReturnType<typeof memoryDatabase>,
      session: unknown,
      log = quietLog()
    ) => takeSandboxOwnEmail(() => db.em, session, log);

    it('allows a sandbox its emails, shared by its people, then refuses', async () => {
      const db = memoryDatabase();
      for (let sent = 0; sent < SANDBOX_OWN_EMAIL_LIMIT; sent++)
        expect(
          await takeEmail(
            db,
            person(
              sent % 2 ? 'floating.nurse.aaaa1111' : 'maple.frontdesk.aaaa1111'
            )
          )
        ).toEqual({
          allowed: true,
          sandbox: 'aaaa1111',
          remaining: SANDBOX_OWN_EMAIL_LIMIT - sent - 1
        });
      expect(await takeEmail(db, person('harbor.frontdesk.aaaa1111'))).toEqual({
        allowed: false,
        reason: 'used'
      });
      expect(sandboxOwnEmailRefusal('used')).toEqual({
        status: 429,
        message: SANDBOX_OWN_EMAIL_USED
      });
      // Its own message, not the AI allowance's.
      expect(SANDBOX_OWN_EMAIL_USED).not.toBe(SANDBOX_AI_ALLOWANCE_USED);
      expect(SANDBOX_OWN_EMAIL_USED).toContain(String(SANDBOX_OWN_EMAIL_LIMIT));
      // Counted apart from the AI allowance, and per sandbox.
      expect(db.counts.get('aaaa1111:ownEmail')).toBe(
        SANDBOX_OWN_EMAIL_LIMIT + 1
      );
      expect(
        (await take(db, person('maple.frontdesk.aaaa1111'), 'summary')).allowed
      ).toBe(true);
      expect(
        (await takeEmail(db, person('maple.frontdesk.bbbb2222'))).allowed
      ).toBe(true);
    });

    it('refuses anyone outside a sandbox without touching the database', async () => {
      const db = memoryDatabase();
      expect(
        await takeEmail(db, { email: 'maple.frontdesk@example.com' })
      ).toEqual({ allowed: false, reason: 'outside' });
      expect(await takeEmail(db, undefined)).toEqual({
        allowed: false,
        reason: 'outside'
      });
      expect(db.state.writes).toBe(0);
      expect(sandboxOwnEmailRefusal('outside')).toEqual({
        status: 403,
        message: SANDBOX_OWN_EMAIL_OUTSIDE
      });
    });

    it('stops every sandbox together at the hourly limit', async () => {
      const db = memoryDatabase();
      db.counts.set('_all:ownEmail', DEMO_OWN_EMAIL_HOURLY_LIMIT);
      expect(await takeEmail(db, person('maple.frontdesk.cccc3333'))).toEqual({
        allowed: false,
        reason: 'busy'
      });
      expect(sandboxOwnEmailRefusal('busy')).toEqual({
        status: 429,
        message: DEMO_OWN_EMAIL_BUSY
      });
    });

    it('fails closed when the email cannot be counted, logging no address', async () => {
      const db = memoryDatabase();
      const log = quietLog();
      db.state.fail = 2;
      expect(
        await takeEmail(db, person('maple.frontdesk.dddd4444'), log)
      ).toEqual({ allowed: false, reason: 'unavailable' });
      expect(sandboxOwnEmailRefusal('unavailable')).toEqual({
        status: 503,
        message: SANDBOX_OWN_EMAIL_UNAVAILABLE
      });
      expect(log.entries).toHaveLength(1);
      expect(log.entries[0].meta).toEqual({
        sandboxId: 'dddd4444',
        use: 'ownEmail',
        errorType: 'ConnectionException'
      });
      expect(JSON.stringify(log.entries)).not.toContain('@');
    });

    it("deletes a sandbox's email count in the sweep", async () => {
      const db = memoryDatabase();
      await takeEmail(db, person('maple.frontdesk.eeee5555'));
      expect(
        await purgeSandboxAiUsage(db.em, 'eeee5555-1111-4000-8000-000000000000')
      ).toEqual({ demo_sandbox_ai_usage: 1 });
      expect([...db.counts.keys()]).toEqual(['_all:ownEmail']);
    });
  });
});
