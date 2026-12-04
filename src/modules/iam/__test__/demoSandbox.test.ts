import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { isSandboxEmail } from '@launch-clinic/core';
import type { EntityManager } from '@mikro-orm/core';
import { wrapEmWithTenantContext } from '@forklaunch/core/persistence';
import type * as SandboxServiceModule from '../domain/services/demoSandbox.service';
import type * as SandboxEntityModule from '../persistence/entities/demoSandbox.entity';
import {
  cleanupTestDatabase,
  clearDatabase,
  setupTestDatabase,
  TestSetupResult
} from './test-utils';

// Demo sandboxes, the IAM half: making one (sign-ins, clinics, a signed-in
// session), the per-visitor limit and the cap, ending one, and deleting its
// sign-ins and clinics. The visits service is a stand-in that records the
// seed calls it gets.
const ORIGIN = 'http://localhost:3000';
const HOUR = 60 * 60 * 1000;

describe('demo sandboxes (IAM)', () => {
  let orm: NonNullable<TestSetupResult['orm']>;
  let auth: import('../auth').BetterAuth;
  let visits: Server;
  let visitsUrl = '';
  let visitsAnswer = 200;
  const seeds: { sandboxId: string; organizations: Record<string, string> }[] =
    [];
  let clock = new Date();
  // Loaded after the test database is up: they read the service's settings.
  let DemoSandboxService: typeof SandboxServiceModule.DemoSandboxService;
  let DemoSandboxLimitError: typeof SandboxServiceModule.DemoSandboxLimitError;
  let DemoSandbox: typeof SandboxEntityModule.DemoSandbox;

  const service = (
    limits?: ConstructorParameters<
      typeof SandboxServiceModule.DemoSandboxService
    >[2]['limits']
  ) =>
    new DemoSandboxService(
      auth,
      {
        // Bound as IAM's controller binds them.
        shared: () =>
          wrapEmWithTenantContext(
            orm.em.fork(),
            'iam:identity-service:v1'
          ) as EntityManager,
        forTenant: (organizationId) =>
          wrapEmWithTenantContext(
            orm.em.fork(),
            organizationId
          ) as EntityManager
      },
      {
        enabled: true,
        hmacSecretKey: process.env.HMAC_SECRET_KEY as string,
        visitsUrl,
        log: () => undefined,
        now: () => clock,
        limits
      }
    );

  const request = (path: string, body: unknown, cookie: string) =>
    auth.handler(
      new Request(`http://localhost:8000/api/auth${path}`, {
        method: 'POST',
        headers: { origin: ORIGIN, 'content-type': 'application/json', cookie },
        body: JSON.stringify(body)
      })
    );
  const cookieOf = (cookies: string[]) =>
    cookies.map((cookie) => cookie.split(';')[0]).join('; ');
  const sessionOf = async (cookie: string) => {
    const { withAuthEncryptionPolicy } =
      await import('../domain/utils/authEncryptionPolicy.util');
    return withAuthEncryptionPolicy(() =>
      auth.api.getSession({ headers: new Headers({ cookie }) })
    );
  };
  const count = (table: string, where: string, values: string[]) =>
    orm.em
      .fork()
      .getConnection()
      .execute<{ count: string }[]>(
        `select count(*)::text as count from "${table}" where ${where} in (${values.map(() => '?').join(', ')})`,
        values
      )
      .then((rows) => Number(rows[0].count));

  beforeAll(async () => {
    process.env.DEMO_LOCKED = 'true';
    process.env.CORS_ORIGINS = ORIGIN;
    process.env.BETTER_AUTH_URL = 'http://localhost:8000';
    visits = createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        if (
          req.url === '/internal/demo-sandbox/seed' &&
          req.headers.authorization
        )
          seeds.push(JSON.parse(body));
        res.writeHead(visitsAnswer, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ patientsCreated: 6, visitsCreated: 14 }));
      });
    });
    await new Promise<void>((resolve) =>
      visits.listen(0, '127.0.0.1', resolve)
    );
    visitsUrl = `http://127.0.0.1:${(visits.address() as AddressInfo).port}`;
    const setup = await setupTestDatabase();
    if (!setup.orm) throw new Error('The test database did not start');
    orm = setup.orm;
    const { ci, tokens } = await import('../bootstrapper');
    auth = ci.resolve(tokens.BetterAuth) as import('../auth').BetterAuth;
    ({ DemoSandboxService, DemoSandboxLimitError } =
      await import('../domain/services/demoSandbox.service'));
    ({ DemoSandbox } =
      await import('../persistence/entities/demoSandbox.entity'));
  });

  beforeEach(async () => {
    await clearDatabase({ orm });
    seeds.length = 0;
    visitsAnswer = 200;
    clock = new Date();
  });

  afterAll(async () => {
    visits?.close();
    await cleanupTestDatabase();
  });

  it('makes two clinics and three sign-ins of its own and signs the visitor in', async () => {
    const started = await service().start({
      role: 'maple',
      clientAddress: '203.0.113.1'
    });
    expect(started.expiresAt.getTime() - clock.getTime()).toBe(120 * 60_000);

    const row = await orm.em
      .fork()
      .findOneOrFail(DemoSandbox, started.sandboxId);
    expect(row.status).toBe('live');
    expect(row.clientKey).not.toContain('203.0.113.1');
    // The visits service was asked to write the sample data into those two clinics.
    expect(seeds).toEqual([
      {
        sandboxId: started.sandboxId,
        organizations: {
          maple: row.mapleOrganizationId,
          harbor: row.harborOrganizationId
        }
      }
    ]);

    const cookie = cookieOf(started.cookies);
    const session = await sessionOf(cookie);
    expect(session?.user.id).toBe(row.mapleUserId);
    expect(isSandboxEmail(session?.user.email)).toBe(true);
    expect(
      (session?.session as { activeOrganizationId?: string } | undefined)
        ?.activeOrganizationId
    ).toBe(row.mapleOrganizationId);
    // The nurse works at both, as in the shared demo; the front desks at one each.
    expect(
      await count('member', 'organization_id', [row.mapleOrganizationId!])
    ).toBe(2);
    expect(await count('member', 'user_id', [row.bothUserId!])).toBe(2);

    const current = await service().current(new Headers({ cookie }));
    expect(current).toMatchObject({
      sandboxId: started.sandboxId,
      role: 'maple'
    });
  });

  it('keeps one sandbox out of another sandbox’s clinics', async () => {
    const first = await service().start({
      role: 'maple',
      clientAddress: '203.0.113.1'
    });
    const second = await service().start({
      role: 'maple',
      clientAddress: '203.0.113.2'
    });
    const firstRow = await orm.em
      .fork()
      .findOneOrFail(DemoSandbox, first.sandboxId);
    const secondRow = await orm.em
      .fork()
      .findOneOrFail(DemoSandbox, second.sandboxId);
    expect(secondRow.mapleOrganizationId).not.toBe(
      firstRow.mapleOrganizationId
    );

    const hop = await request(
      '/organization/set-active',
      { organizationId: firstRow.mapleOrganizationId },
      cookieOf(second.cookies)
    );
    expect(hop.status).toBe(403);
  });

  it('switches to another of the same sandbox’s people and signs the old session out', async () => {
    const started = await service().start({
      role: 'maple',
      clientAddress: '203.0.113.1'
    });
    const cookie = cookieOf(started.cookies);
    const switched = await service().switchRole(
      new Headers({ cookie }),
      'both'
    );
    const row = await orm.em
      .fork()
      .findOneOrFail(DemoSandbox, started.sandboxId);
    const session = await sessionOf(cookieOf(switched.cookies));
    expect(session?.user.id).toBe(row.bothUserId);
    expect(await sessionOf(cookie)).toBeNull();
  });

  it('switching gives the target a new password and ends every session of both people', async () => {
    const started = await service().start({
      role: 'maple',
      clientAddress: '203.0.113.1'
    });
    const row = await orm.em
      .fork()
      .findOneOrFail(DemoSandbox, started.sandboxId);
    const { withAuthEncryptionPolicy } =
      await import('../domain/utils/authEncryptionPolicy.util');
    // Another device signed in as each of them.
    const other = await withAuthEncryptionPolicy(async () => {
      const { internalAdapter } = await auth.$context;
      return {
        maple: await internalAdapter.createSession(row.mapleUserId!),
        nurse: await internalAdapter.createSession(row.bothUserId!)
      };
    });
    const live = async (token: string) =>
      withAuthEncryptionPolicy(async () =>
        Boolean(await (await auth.$context).internalAdapter.findSession(token))
      );
    expect(await live(other.maple.token)).toBe(true);
    await service().switchRole(
      new Headers({ cookie: cookieOf(started.cookies) }),
      'both'
    );
    expect(await live(other.maple.token)).toBe(false);
    expect(await live(other.nurse.token)).toBe(false);
  });

  it('switches only within the caller’s own sandbox, and only for someone signed in to one', async () => {
    const SandboxModule =
      await import('../domain/services/demoSandbox.service');
    // No session: refused as unauthenticated.
    await expect(
      service().switchRole(new Headers(), 'harbor')
    ).rejects.toBeInstanceOf(SandboxModule.DemoSandboxUnauthorizedError);

    const mine = await service().start({
      role: 'maple',
      clientAddress: '203.0.113.1'
    });
    const theirs = await service().start({
      role: 'maple',
      clientAddress: '203.0.113.2'
    });
    const myRow = await orm.em
      .fork()
      .findOneOrFail(DemoSandbox, mine.sandboxId);
    const theirRow = await orm.em
      .fork()
      .findOneOrFail(DemoSandbox, theirs.sandboxId);
    // The caller names a person; the user is looked up in the caller's own
    // sandbox, so the same request from each caller lands in their own.
    const switched = await service().switchRole(
      new Headers({ cookie: cookieOf(mine.cookies) }),
      'harbor'
    );
    const session = await sessionOf(cookieOf(switched.cookies));
    expect(session?.user.id).toBe(myRow.harborUserId);
    expect([
      theirRow.mapleUserId,
      theirRow.harborUserId,
      theirRow.bothUserId
    ]).not.toContain(session?.user.id);
    // And nothing about the other sandbox's people changed.
    expect(await sessionOf(cookieOf(theirs.cookies))).not.toBeNull();
  });

  it('the nightly reset of the shared demo ends sessions when it restores a password', async () => {
    Object.assign(process.env, {
      DEMO_MAPLE_PASSWORD: 'first-maple-password',
      DEMO_HARBOR_PASSWORD: 'first-harbor-password',
      DEMO_BOTH_PASSWORD: 'first-both-password'
    });
    const { DemoSeedService } =
      await import('../domain/services/demoSeed.service');
    await new DemoSeedService(auth).seed();
    const { withAuthEncryptionPolicy } =
      await import('../domain/utils/authEncryptionPolicy.util');
    const signedIn = await withAuthEncryptionPolicy(() =>
      auth.api.signInEmail({
        body: {
          email: 'maple.frontdesk@example.com',
          password: 'first-maple-password'
        },
        returnHeaders: true
      })
    );
    const cookie = cookieOf(signedIn.headers.getSetCookie());
    expect(await sessionOf(cookie)).not.toBeNull();
    process.env.DEMO_MAPLE_PASSWORD = 'second-maple-password';
    const result = await new DemoSeedService(auth).seed();
    expect(result.passwordsRestored).toBe(1);
    expect(await sessionOf(cookie)).toBeNull();
  });

  it('the demo reset puts a changed role back, and the role change is in the audit trail', async () => {
    Object.assign(process.env, {
      DEMO_MAPLE_PASSWORD: 'first-maple-password',
      DEMO_HARBOR_PASSWORD: 'first-harbor-password',
      DEMO_BOTH_PASSWORD: 'first-both-password'
    });
    const { DemoSeedService, DEMO_SEED_ACTOR } =
      await import('../domain/services/demoSeed.service');
    await new DemoSeedService(auth).seed();
    const connection = orm!.em.fork().getConnection();
    const [member] = (await connection.execute(
      `select "id"::text as id, "role" from "member" order by "created_at" limit 1`
    )) as Array<{ id: string; role: string }>;
    await connection.execute(`update "member" set "role" = 'viewer' where "id" = ?`, [
      member.id
    ]);
    await new DemoSeedService(auth).seed();
    const [restored] = (await connection.execute(
      `select "role" from "member" where "id" = ?`,
      [member.id]
    )) as Array<{ role: string }>;
    expect(restored.role).toBe(member.role);
    const events = (await connection.execute(
      `select "actor_id", "changed_fields" from "identity_audit_event" where "entity_type" = 'Member' and "record_id" = ? and "action" = 'update'`,
      [member.id]
    )) as Array<{ actor_id: string; changed_fields: string[] }>;
    expect(events).toContainEqual(
      expect.objectContaining({ actor_id: DEMO_SEED_ACTOR })
    );
    expect(events.at(-1)?.changed_fields).toContain('role');
  });

  it('limits how many sandboxes one visitor starts in an hour', async () => {
    const sandboxes = service({ perClientPerHour: 2 });
    await sandboxes.start({ role: 'maple', clientAddress: '198.51.100.7' });
    await sandboxes.start({ role: 'harbor', clientAddress: '198.51.100.7' });
    const third = sandboxes.start({
      role: 'both',
      clientAddress: '198.51.100.7'
    });
    await expect(third).rejects.toBeInstanceOf(DemoSandboxLimitError);
    await expect(third).rejects.toMatchObject({
      retryAfterSeconds: expect.any(Number)
    });
    // Someone else is not held back by it...
    await sandboxes.start({ role: 'both', clientAddress: '198.51.100.8' });
    // ...and an hour later the first visitor may start one again.
    clock = new Date(clock.getTime() + HOUR + 1000);
    await sandboxes.start({ role: 'maple', clientAddress: '198.51.100.7' });
  });

  it('limits how many start in an hour from everyone together', async () => {
    const sandboxes = service({ perHour: 2 });
    await sandboxes.start({ role: 'maple', clientAddress: '198.51.100.1' });
    await sandboxes.start({ role: 'maple', clientAddress: '198.51.100.2' });
    await expect(
      sandboxes.start({ role: 'maple', clientAddress: '198.51.100.3' })
    ).rejects.toBeInstanceOf(DemoSandboxLimitError);
  });

  it('ends the oldest sandbox when the cap is reached, and signs everyone in it out', async () => {
    const sandboxes = service({ maxLive: 2 });
    const oldest = await sandboxes.start({
      role: 'maple',
      clientAddress: '198.51.100.1'
    });
    clock = new Date(clock.getTime() + 1000);
    await sandboxes.start({ role: 'maple', clientAddress: '198.51.100.2' });
    clock = new Date(clock.getTime() + 1000);
    await sandboxes.start({ role: 'maple', clientAddress: '198.51.100.3' });

    const rows = await orm.em
      .fork()
      .find(DemoSandbox, {}, { orderBy: { createdAt: 'ASC' } });
    expect(rows.map((row) => row.status)).toEqual(['ended', 'live', 'live']);
    expect(rows[0].endReason).toBe('evicted');
    expect(await sessionOf(cookieOf(oldest.cookies))).toBeNull();
    // The sweep is told to delete it.
    expect((await sandboxes.due()).map((due) => due.sandboxId)).toEqual([
      oldest.sandboxId
    ]);
  });

  it('ends a sandbox when its time is up and then deletes its sign-ins and clinics, keeping the record', async () => {
    const sandboxes = service();
    const ending = await sandboxes.start({
      role: 'both',
      clientAddress: '198.51.100.1'
    });
    const staying = await sandboxes.start({
      role: 'maple',
      clientAddress: '198.51.100.2'
    });
    const row = await orm.em
      .fork()
      .findOneOrFail(DemoSandbox, ending.sandboxId);
    const organizations = [row.mapleOrganizationId!, row.harborOrganizationId!];
    const users = [row.mapleUserId!, row.harborUserId!, row.bothUserId!];

    expect(await sandboxes.due()).toEqual([]);
    // Two hours later, both are due; the second one was made later but in the same minute.
    clock = new Date(clock.getTime() + 120 * 60_000);
    const due = await sandboxes.due();
    expect(due.map((sandbox) => sandbox.sandboxId).toSorted()).toEqual(
      [ending.sandboxId, staying.sandboxId].toSorted()
    );
    expect(
      due.find((sandbox) => sandbox.sandboxId === ending.sandboxId)
    ).toEqual({
      sandboxId: ending.sandboxId,
      organizationIds: organizations,
      userIds: users
    });
    expect(await sessionOf(cookieOf(ending.cookies))).toBeNull();

    const before = {
      user: await count('user', 'id', users),
      account: await count('account', 'user_id', users),
      member: await count('member', 'organization_id', organizations),
      organization: await count('organization', 'id', organizations)
    };
    expect(before).toEqual({ user: 3, account: 3, member: 4, organization: 2 });

    const report = { visits: { patient: 6, visit: 14, clinic: 2 } };
    const rows = await sandboxes.purge(ending.sandboxId, report);
    expect(rows).toMatchObject({
      user: 3,
      account: 3,
      member: 4,
      organization: 2
    });
    expect({
      user: await count('user', 'id', users),
      account: await count('account', 'user_id', users),
      session: await count('session', 'user_id', users),
      member: await count('member', 'organization_id', organizations),
      organization: await count('organization', 'id', organizations)
    }).toEqual({ user: 0, account: 0, session: 0, member: 0, organization: 0 });

    // The record stays, without the visitor's address key.
    const record = await orm.em
      .fork()
      .findOneOrFail(DemoSandbox, ending.sandboxId);
    expect(record.status).toBe('purged');
    expect(record.clientKey).toBeNull();
    expect(record.purgeReport).toMatchObject({
      visits: report.visits,
      iam: { user: 3 }
    });
    // Deleting again is harmless.
    await sandboxes.purge(ending.sandboxId, report);
    expect((await sandboxes.due()).map((sandbox) => sandbox.sandboxId)).toEqual(
      [staying.sandboxId]
    );
  });

  it('cleans up a sandbox whose seed failed', async () => {
    visitsAnswer = 500;
    await expect(
      service().start({ role: 'maple', clientAddress: '198.51.100.1' })
    ).rejects.toThrow(/visits answered 500/);
    const [row] = await orm.em.fork().find(DemoSandbox, {});
    expect(row).toMatchObject({ status: 'ended', endReason: 'failed' });
    const [due] = await service().due();
    expect(due.userIds).toHaveLength(3);
    await service().purge(due.sandboxId, {});
    expect(await count('user', 'id', due.userIds)).toBe(0);
  });
});
