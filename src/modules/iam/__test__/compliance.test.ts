import {
  cleanupTestDatabase,
  clearDatabase,
  setupTestData,
  setupTestDatabase,
  TEST_TOKENS,
  TestSetupResult
} from './test-utils';

const USER_ID = '123e4567-e89b-12d3-a456-426614174000';

describe('IAM personal data: encrypted at rest, exported and erased under the identity context', () => {
  let orm: TestSetupResult['orm'];

  beforeAll(async () => {
    const setup = await setupTestDatabase();
    orm = setup.orm;
  });

  beforeEach(async () => {
    await clearDatabase({ orm });
    if (!orm) throw new Error('ORM not initialized');
    await setupTestData(orm.em.fork());
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  it('stores user and session personal fields as ciphertext with an email blind index', async () => {
    if (!orm) throw new Error('ORM not initialized');
    const [user] = (await orm.em
      .getConnection()
      .execute(
        `select "email_sealed", "email_sealed_idx", "first_name_sealed", "phone_number_sealed" from "user" where "id" = ?`,
        [USER_ID]
      )) as Array<Record<string, string>>;
    expect(user.email_sealed).not.toContain('test@example.com');
    expect(user.email_sealed_idx).toMatch(/^bi1:/);
    expect(user.first_name_sealed).not.toBe('John');
    expect(user.phone_number_sealed).not.toBe('+1234567890');

    const [session] = (await orm.em
      .getConnection()
      .execute(`select "ip_address_sealed" from "session"`)) as Array<
      Record<string, string>
    >;
    expect(session.ip_address_sealed).not.toBe('127.0.0.1');

    // No plaintext copy of these fields is left in the schema (contract step
    // Migration20261203120000).
    const plaintext = (await orm.em.getConnection().execute(
      `select table_name, column_name from information_schema.columns
        where (table_name = 'user' and column_name in ('email', 'name', 'first_name', 'last_name', 'image', 'phone_number'))
           or (table_name = 'invitation' and column_name = 'email')
           or (table_name = 'session' and column_name in ('ip_address', 'user_agent'))`
    )) as unknown[];
    expect(plaintext).toEqual([]);
  });

  it('finds a user by email in any case under the identity context', async () => {
    if (!orm) throw new Error('ORM not initialized');
    const { withAuthEncryptionPolicy } = await import(
      '../domain/utils/authEncryptionPolicy.util'
    );
    const { User } = await import('../persistence/entities/user.entity');
    const em = orm.em.fork();
    const found = await withAuthEncryptionPolicy(() =>
      em.findOne(User, { email: 'Test@Example.com' })
    );
    expect(found?.id).toBe(USER_ID);
    expect(withAuthEncryptionPolicy(() => found?.firstName?.deanon)).toBe('John');
  });

  it('exports the subject\'s personal data in plaintext', async () => {
    const { exportUserDataRoute } = await import(
      '../api/routes/compliance.routes'
    );
    const response = await exportUserDataRoute.sdk.exportuserdata({
      params: { userId: USER_ID },
      headers: { authorization: TEST_TOKENS.AUTH }
    });
    expect(response.code).toBe(200);
    if (response.code !== 200) return;
    const users = response.response.entities.User as Array<
      Record<string, unknown>
    >;
    expect(users[0]).toMatchObject({
      email: 'test@example.com',
      firstName: 'John',
      lastName: 'Doe',
      phoneNumber: '+1234567890'
    });
  });

  it('erases the subject\'s records', async () => {
    const { eraseUserDataRoute } = await import(
      '../api/routes/compliance.routes'
    );
    const response = await eraseUserDataRoute.sdk.eraseuserdata({
      params: { userId: USER_ID },
      headers: { authorization: TEST_TOKENS.AUTH }
    });
    expect(response.code).toBe(200);
    if (!orm) throw new Error('ORM not initialized');
    const rows = (await orm.em
      .getConnection()
      .execute(`select count(*)::int as n from "user" where "id" = ?`, [
        USER_ID
      ])) as Array<{ n: number }>;
    expect(rows[0].n).toBe(0);
  });
});
