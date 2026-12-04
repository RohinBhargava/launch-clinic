import {
  cleanupTestDatabase,
  clearDatabase,
  setupTestDatabase,
  TestSetupResult
} from './test-utils';

// IAM writes to records holding personal or credential data, Better Auth's
// included, leave an audit row in the same transaction.
describe('identity audit trail', () => {
  let orm: TestSetupResult['orm'];
  let auth: import('../auth').BetterAuth;
  const rows = (sql: string, params: unknown[] = []) =>
    orm!.em.getConnection().execute(sql, params) as Promise<
      Array<Record<string, unknown>>
    >;

  beforeAll(async () => {
    process.env.DEMO_LOCKED = 'false';
    process.env.CORS_ORIGINS = 'http://localhost:3000';
    process.env.BETTER_AUTH_URL = 'http://localhost:8000';
    orm = (await setupTestDatabase()).orm;
    const { ci, tokens } = await import('../bootstrapper');
    auth = ci.resolve(tokens.BetterAuth) as import('../auth').BetterAuth;
  });

  beforeEach(async () => {
    await clearDatabase({ orm });
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  it('records a sign-up: the user and account created, by the person signing up, with no personal data', async () => {
    const { withAuthEncryptionPolicy } =
      await import('../domain/utils/authEncryptionPolicy.util');
    const { withAuditActor, ANONYMOUS_ACTOR } =
      await import('../domain/utils/identityAudit.util');
    const response = await withAuthEncryptionPolicy(() =>
      withAuditActor(ANONYMOUS_ACTOR, () =>
        auth.handler(
          new Request('http://localhost:8000/api/auth/sign-up/email', {
            method: 'POST',
            headers: {
              origin: 'http://localhost:3000',
              'content-type': 'application/json'
            },
            body: JSON.stringify({
              email: 'audited@example.com',
              password: 'a-long-test-password',
              name: 'Ada Audit',
              firstName: 'Ada',
              lastName: 'Audit'
            })
          })
        )
      )
    );
    expect(response.status).toBe(200);
    const events = await rows(
      `select "actor_id", "action", "entity_type", "record_id", "occurred_at" from "identity_audit_event" order by "occurred_at"`
    );
    const [user] = await rows(`select "id" from "user"`);
    // No one was signed in: the person signing up is named as the actor.
    expect(events).toContainEqual(
      expect.objectContaining({
        actor_id: user.id,
        action: 'create',
        entity_type: 'User',
        record_id: user.id
      })
    );
    expect(events.map((event) => event.actor_id)).not.toContain('anonymous');
    expect(events.map((event) => event.entity_type)).toContain('Account');
    expect(JSON.stringify(events)).not.toContain('audited@example.com');
  });

  it("audits Better Auth's bulk deletes one record at a time", async () => {
    const { withAuthEncryptionPolicy } =
      await import('../domain/utils/authEncryptionPolicy.util');
    const { setupTestData } = await import('./test-utils');
    await setupTestData(orm!.em.fork());
    const userId = '123e4567-e89b-12d3-a456-426614174000';
    const [session] = await rows(
      `select "id" from "session" where "user_id" = ?`,
      [userId]
    );
    const context = await auth.$context;
    await withAuthEncryptionPolicy(() =>
      context.internalAdapter.deleteUserSessions(userId)
    );
    expect(
      await rows(`select "id" from "session" where "user_id" = ?`, [userId])
    ).toHaveLength(0);
    const deletes = await rows(
      `select "entity_type" from "identity_audit_event" where "action" = 'delete' and "record_id" = ?`,
      [session.id]
    );
    expect(deletes).toEqual([{ entity_type: 'Session' }]);
  });

  it('records every grant, change and revoke of a role, whichever path makes it, with the actor', async () => {
    const { withAuthEncryptionPolicy } =
      await import('../domain/utils/authEncryptionPolicy.util');
    const { withAuditActor } =
      await import('../domain/utils/identityAudit.util');
    const context = await auth.$context;
    const adapter = context.adapter;
    const organizationId = '11111111-1111-4111-8111-111111111111';
    const userId = '22222222-2222-4222-8222-222222222222';
    const asAdmin = <T>(fn: () => Promise<T>) =>
      withAuthEncryptionPolicy(() => withAuditActor('admin-user', fn));
    // Written straight through the adapter, as the demo seed does: no Better
    // Auth endpoint (and so no endpoint hook) is involved.
    const member = await asAdmin(() =>
      adapter.create<Record<string, unknown>>({
        model: 'member',
        data: { organizationId, userId, role: 'viewer', createdAt: new Date() }
      })
    );
    await asAdmin(() =>
      adapter.update({
        model: 'member',
        where: [{ field: 'id', value: member.id as string }],
        update: { role: 'admin' }
      })
    );
    await asAdmin(() =>
      adapter.delete({
        model: 'member',
        where: [{ field: 'id', value: member.id as string }]
      })
    );
    const events = await rows(
      `select "actor_id", "action", "changed_fields" from "identity_audit_event" where "entity_type" = 'Member' and "record_id" = ? order by "occurred_at", "action"`,
      [member.id]
    );
    expect(
      events.map((event) => String(event.action)).sort((a, b) => a.localeCompare(b))
    ).toEqual([
      'create',
      'delete',
      'update'
    ]);
    expect(events.every((event) => event.actor_id === 'admin-user')).toBe(
      true
    );
    const update = events.find((event) => event.action === 'update');
    expect(update?.changed_fields).toContain('role');
  });

  it('refuses to change or delete an audit row', async () => {
    await rows(
      `insert into "identity_audit_event" ("id", "created_at", "updated_at", "actor_id", "action", "entity_type", "record_id", "occurred_at") values (gen_random_uuid(), now(), now(), 'service:iam', 'create', 'User', 'u', now())`
    );
    await expect(
      rows(`update "identity_audit_event" set "action" = 'x'`)
    ).rejects.toThrow(/cannot be changed or deleted/);
    await expect(rows(`delete from "identity_audit_event"`)).rejects.toThrow(
      /cannot be changed or deleted/
    );
  });
});
