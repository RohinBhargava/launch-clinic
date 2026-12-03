import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { generateHmacAuthHeaders } from '@forklaunch/core/http';
import {
  SANDBOX_AI_ALLOWANCE,
  SANDBOX_EMAIL_DOMAIN,
  SANDBOX_SHARED_TENANT,
  takeSandboxAiAllowance
} from '@launch-clinic/core';
import {
  cleanupTestDatabase,
  clearDatabase,
  setupTestDatabase,
  TestSetupResult
} from './test-utils';

// Demo sandboxes, the assistant half: each sandbox's assistant turns are
// counted in this service's Postgres database, a turn that cannot be counted
// is refused (fail closed), and the sweep's purge deletes the counts.

describe('demo sandboxes (assistant)', () => {
  let setup: TestSetupResult;
  const orm = () => {
    if (!setup.orm) throw new Error('The test database did not start');
    return setup.orm;
  };
  const sql = (text: string, params: unknown[] = []) =>
    orm().em.fork().getConnection().execute(text, params, 'all') as Promise<
      Record<string, unknown>[]
    >;
  const allowanceCounts = async () =>
    Object.fromEntries(
      (
        await sql(
          'select "sandbox_id", "use", "count" from "demo_sandbox_ai_usage"'
        )
      ).map((row) => [
        `${String(row.sandbox_id)}:${String(row.use)}`,
        Number(row.count)
      ])
    );

  // The same counting the agent routes do, on this service's own database.
  const take = async (session: unknown) => {
    const { ci, tokens } = await import('../bootstrapper');
    const factory = ci.scopedResolver(tokens.EntityMgr);
    const logged: Record<string, unknown>[] = [];
    const result = await takeSandboxAiAllowance(
      () => factory({ context: { tenantId: SANDBOX_SHARED_TENANT } }),
      session,
      'assistant',
      { error: (_message, meta) => void logged.push(meta ?? {}) }
    );
    return { result, logged };
  };
  const person = (local: string, short: string) => ({
    email: `${local}.${short}@${SANDBOX_EMAIL_DOMAIN}`
  });

  beforeAll(async () => {
    setup = await setupTestDatabase();
  });

  beforeEach(async () => {
    await clearDatabase({ orm: setup.orm });
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  it('counts a sandbox’s assistant turns in the database and refuses past the allowance', async () => {
    const short = randomUUID().slice(0, 8);
    for (let turn = 0; turn < SANDBOX_AI_ALLOWANCE.assistant; turn++)
      expect(
        (
          await take(
            person(turn % 2 ? 'maple.frontdesk' : 'floating.nurse', short)
          )
        ).result.allowed
      ).toBe(true);
    expect((await take(person('harbor.frontdesk', short))).result).toEqual({
      allowed: false,
      sandbox: short,
      reason: 'used',
      remaining: 0
    });
    expect(await allowanceCounts()).toEqual({
      [`${short}:assistant`]: SANDBOX_AI_ALLOWANCE.assistant + 1
    });
  });

  it('refuses a sandbox turn that cannot be counted, and never counts anyone else', async () => {
    const short = randomUUID().slice(0, 8);
    await sql(
      'alter table "demo_sandbox_ai_usage" rename to "demo_sandbox_ai_usage_away"'
    );
    try {
      const refused = await take(person('maple.frontdesk', short));
      expect(refused.result).toEqual({
        allowed: false,
        sandbox: short,
        reason: 'unavailable',
        remaining: 0
      });
      // Logged with the sandbox's short id, never the sign-in address.
      expect(refused.logged).toHaveLength(1);
      expect(refused.logged[0]).toMatchObject({ sandboxId: short });
      expect(JSON.stringify(refused.logged)).not.toContain('@');

      // The shared password demo and real clinics need no database here.
      expect(
        (await take({ email: 'maple.frontdesk@example.com' })).result
      ).toEqual({ allowed: true });
      expect((await take(undefined)).result).toEqual({ allowed: true });
    } finally {
      await sql(
        'alter table "demo_sandbox_ai_usage_away" rename to "demo_sandbox_ai_usage"'
      );
    }
  });

  it('deletes an ended sandbox’s counts when the sweep asks, and only that sandbox’s', async () => {
    const { forklaunchExpress, SchemaValidator } =
      await import('@launch-clinic/core');
    const { surfaceFromTestClaims } = await import('@forklaunch/testing');
    const { ci, tokens } = await import('../bootstrapper');
    const { demoSandboxRouter } =
      await import('../api/routes/demoSandbox.routes');
    const app = forklaunchExpress(
      SchemaValidator(),
      ci.resolve(tokens.OtelCollector),
      { cors: 'environment', auth: surfaceFromTestClaims }
    );
    app.use(demoSandboxRouter);
    const server = await new Promise<Server>((resolve) => {
      const listening = app.listen(0, '127.0.0.1', () =>
        resolve(listening as unknown as Server)
      ) as unknown as Server;
    });
    try {
      const ending = randomUUID();
      const staying = randomUUID();
      await take(person('maple.frontdesk', ending.slice(0, 8)));
      await take(person('maple.frontdesk', ending.slice(0, 8)));
      await take(person('maple.frontdesk', staying.slice(0, 8)));

      const path = '/internal/demo-sandbox/purge';
      const body = {
        sandboxId: ending,
        organizationIds: [randomUUID(), randomUUID()],
        userIds: [randomUUID()]
      };
      const response = await fetch(
        `http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            ...generateHmacAuthHeaders({
              secretKey: process.env.HMAC_SECRET_KEY as string,
              method: 'POST',
              path,
              body
            })
          },
          body: JSON.stringify(body)
        }
      );
      expect(response.status).toBe(200);
      const answer = (await response.json()) as {
        rows: Record<string, number>;
      };
      expect(answer.rows.demo_sandbox_ai_usage).toBe(1);
      expect(await allowanceCounts()).toEqual({
        [`${staying.slice(0, 8)}:assistant`]: 1
      });
    } finally {
      server.close();
    }
  });
});
