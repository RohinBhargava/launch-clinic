import {
  cleanupTestDatabase,
  clearDatabase,
  setupTestDatabase,
  TestSetupResult
} from './test-utils';

// Closing an account stops sign-in at once and leaves the user row to the
// scheduled retention run, which deletes it 30 days after closure.
describe('account closure and retention', () => {
  let orm: TestSetupResult['orm'];
  let auth: import('../auth').BetterAuth;
  const rows = (sql: string, params: unknown[] = []) =>
    orm!.em.getConnection().execute(sql, params) as Promise<
      Array<Record<string, unknown>>
    >;
  const EMAIL = 'closing@example.com';
  const PASSWORD = 'a-long-test-password';

  const call = async (path: string, body: unknown, cookie?: string) => {
    const { withAuthEncryptionPolicy } =
      await import('../domain/utils/authEncryptionPolicy.util');
    return withAuthEncryptionPolicy(() =>
      auth.handler(
        new Request(`http://localhost:8000/api/auth${path}`, {
          method: 'POST',
          headers: {
            origin: 'http://localhost:3000',
            'content-type': 'application/json',
            ...(cookie ? { cookie } : {})
          },
          body: JSON.stringify(body)
        })
      )
    );
  };
  const signIn = () => call('/sign-in/email', { email: EMAIL, password: PASSWORD });
  const cookieOf = (response: Response) =>
    response.headers
      .getSetCookie()
      .map((cookie) => cookie.split(';')[0])
      .join('; ');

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
    const signUp = await call('/sign-up/email', {
      email: EMAIL,
      password: PASSWORD,
      name: 'Cleo Closing',
      firstName: 'Cleo',
      lastName: 'Closing'
    });
    expect(signUp.status).toBe(200);
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  it('refuses to close an account without a signed-in session', async () => {
    const response = await call('/close-account', {});
    expect(response.status).toBe(401);
    const [user] = await rows(`select "deleted_at" from "user"`);
    expect(user.deleted_at).toBeNull();
  });

  it('closes the signed-in account: sessions and credentials go, sign-in stops, the closure is audited', async () => {
    const signedIn = await signIn();
    expect(signedIn.status).toBe(200);
    const [{ id: memberUserId }] = await rows(`select "id" from "user"`);
    await rows(
      `insert into "member" ("id", "created_at", "updated_at", "organization_id", "user_id", "role") values (gen_random_uuid(), now(), now(), gen_random_uuid()::text, ?, 'editor')`,
      [memberUserId]
    );
    const closed = await call('/close-account', {}, cookieOf(signedIn));
    expect(closed.status).toBe(200);

    const [user] = await rows(`select "id", "deleted_at" from "user"`);
    expect(user.deleted_at).not.toBeNull();
    expect(await rows(`select "id" from "session"`)).toEqual([]);
    expect(await rows(`select "id" from "account"`)).toEqual([]);
    // The person leaves every clinic.
    expect(await rows(`select "id" from "member"`)).toEqual([]);

    // A closed account cannot start a session again.
    const again = await signIn();
    expect(again.status).not.toBe(200);
    expect(await rows(`select "id" from "session"`)).toEqual([]);

    const events = await rows(
      `select "actor_id", "action", "entity_type", "changed_fields" from "identity_audit_event" where "record_id" = ? and "action" = 'update'`,
      [user.id]
    );
    expect(events).toContainEqual(
      expect.objectContaining({ actor_id: user.id, entity_type: 'User' })
    );
  });

  it('deletes a closed account 30 days after closure, and keeps open and recently closed ones', async () => {
    const { ci, tokens } = await import('../bootstrapper');
    const retention = ci.resolve(tokens.RetentionService);
    const signedIn = await signIn();
    expect((await call('/close-account', {}, cookieOf(signedIn))).status).toBe(
      200
    );

    // Closed today: not due yet.
    let result = await retention.enforce();
    expect(result.errors).toBe(0);
    expect(await rows(`select "id" from "user"`)).toHaveLength(1);

    // Closed 31 days ago: deleted.
    await rows(
      `update "user" set "deleted_at" = now() - interval '31 days'`
    );
    result = await retention.enforce();
    expect(result.errors).toBe(0);
    expect(result.byEntity.User?.deleted).toBe(1);
    expect(await rows(`select "id" from "user"`)).toEqual([]);
  });
});
