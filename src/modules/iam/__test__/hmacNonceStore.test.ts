import { randomUUID } from 'node:crypto';
import { sqlHmacNonceStore } from '../domain/utils/hmacNonceStore.util';
import {
  cleanupTestDatabase,
  setupTestDatabase,
  TestSetupResult
} from './test-utils';

// Two IAM instances share one database. Each builds its own store, the way
// each process does at startup.
describe('signed-request nonces are shared by every IAM instance', () => {
  let orm: TestSetupResult['orm'];

  beforeAll(async () => {
    orm = (await setupTestDatabase()).orm;
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  const instance = () =>
    sqlHmacNonceStore(() => {
      const connection = orm!.em.fork().getConnection();
      return (sql, params) => connection.execute(sql, params as never[]);
    });

  it('a request replayed on a second instance is refused', async () => {
    const nonce = `7:default${randomUUID()}`;
    expect(await instance().claim(nonce, 60_000)).toBe(true);
    expect(await instance().claim(nonce, 60_000)).toBe(false);
  });

  it('a nonce whose window has passed can be claimed again', async () => {
    const nonce = `7:default${randomUUID()}`;
    expect(await instance().claim(nonce, 1)).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(await instance().claim(nonce, 60_000)).toBe(true);
  });

  it('the IAM routes use the shared store', async () => {
    const { ci, tokens } = await import('../bootstrapper');
    const store = ci.resolve(tokens.HmacNonceStore);
    const nonce = `7:default${randomUUID()}`;
    expect(await store.claim(nonce, 60_000)).toBe(true);
    expect(await instance().claim(nonce, 60_000)).toBe(false);
  });
});
