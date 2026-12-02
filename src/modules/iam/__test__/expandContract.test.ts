import { randomUUID } from 'node:crypto';
import {
  cleanupTestDatabase,
  clearDatabase,
  setupTestDatabase,
  TestSetupResult
} from './test-utils';

// Users' personal fields are being moved to encrypted columns by
// expand/contract (Migration20261201191218/191219). Until the contract step,
// the release before this one (which reads and writes the plaintext columns)
// may still be running against the same database. These tests run its
// queries against the expanded schema, and check that this release finds
// what that release writes.
describe('expand/contract: the previous release keeps working', () => {
  let orm: TestSetupResult['orm'];
  let auth: import('../auth').BetterAuth;
  const sql = (text: string, params: unknown[] = []) =>
    orm!.em.getConnection().execute(text, params) as Promise<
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

  const withIdentity = async <T>(fn: () => Promise<T>) => {
    const { withAuthEncryptionPolicy } =
      await import('../domain/utils/authEncryptionPolicy.util');
    return withAuthEncryptionPolicy(fn);
  };

  it('a user this release signs up is found by the previous release by plaintext email', async () => {
    const response = await withIdentity(() =>
      auth.handler(
        new Request('http://localhost:8000/api/auth/sign-up/email', {
          method: 'POST',
          headers: {
            origin: 'http://localhost:3000',
            'content-type': 'application/json'
          },
          body: JSON.stringify({
            email: 'new.release@example.com',
            password: 'a-long-test-password',
            name: 'Nia New',
            firstName: 'Nia',
            lastName: 'New'
          })
        })
      )
    );
    expect(response.status).toBe(200);
    const rows = await sql(
      `select "id", "email", "name", "first_name", "last_name", "email_sealed" from "user" where "email" = ?`,
      ['new.release@example.com']
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      email: 'new.release@example.com',
      name: 'Nia New',
      first_name: 'Nia',
      last_name: 'New'
    });
    expect(String(rows[0].email_sealed)).not.toContain('new.release');
  });

  it("the previous release's inserts still work, its uniqueness still holds, and this release finds the row", async () => {
    const id = randomUUID();
    // Exactly the columns the previous release writes.
    await sql(
      `insert into "user" ("id", "created_at", "updated_at", "email", "email_verified", "name", "first_name", "last_name")
       values (?, now(), now(), 'old.release@example.com', false, 'Otto Old', 'Otto', 'Old')`,
      [id]
    );
    await expect(
      sql(
        `insert into "user" ("id", "created_at", "updated_at", "email", "email_verified", "name", "first_name", "last_name")
         values (?, now(), now(), 'old.release@example.com', false, 'Twin', 'T', 'W')`,
        [randomUUID()]
      )
    ).rejects.toThrow(/user_email_unique/);

    const context = await auth.$context;
    const found = await withIdentity(() =>
      context.internalAdapter.findUserByEmail('old.release@example.com')
    );
    expect(found?.user.id).toBe(id);
    expect(found?.user.email).toBe('old.release@example.com');
    expect(found?.user.name).toBe('Otto Old');
    expect(found?.user).not.toHaveProperty('legacyEmail');
  });

  it('the backfill seals what the previous release wrote, leaving its columns as they were', async () => {
    const id = randomUUID();
    await sql(
      `insert into "user" ("id", "created_at", "updated_at", "email", "email_verified", "name", "first_name", "last_name")
       values (?, now(), now(), 'late.writer@example.com', false, 'Lee Late', 'Lee', 'Late')`,
      [id]
    );
    const { Migration20261201191219 } =
      await import('../migrations-postgresql/Migration20261201191219');
    const migration = new Migration20261201191219(
      orm!.em.getDriver() as never,
      orm!.config as never
    );
    await migration.up();
    const [row] = await sql(
      `select "email", "email_sealed", "email_sealed_idx", "first_name_sealed" from "user" where "id" = ?`,
      [id]
    );
    expect(row.email).toBe('late.writer@example.com');
    expect(String(row.email_sealed)).toMatch(/^v\d:/);
    expect(String(row.email_sealed_idx)).toMatch(/^bi1:/);
    expect(String(row.first_name_sealed)).not.toBe('Lee');
  });
});
