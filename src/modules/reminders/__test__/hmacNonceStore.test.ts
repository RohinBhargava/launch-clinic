import { randomUUID } from 'node:crypto';
import { ttlCacheHmacNonceStore } from '@forklaunch/core/http';
import { RedisTtlCache } from '@forklaunch/infrastructure-redis';
import { FieldEncryptor } from '@forklaunch/core/persistence';
import { cleanupTestDatabase, setupTestDatabase } from './test-utils';

// A second instance of the service builds its own store over the same Redis,
// the way each process does at startup.
describe('signed-request nonces are shared by every reminders instance', () => {
  let secondInstance: RedisTtlCache;

  beforeAll(async () => {
    await setupTestDatabase();
    const quiet = { info() {}, warn() {}, error() {}, debug() {} };
    secondInstance = new RedisTtlCache(
      60_000,
      quiet as never,
      { url: process.env.REDIS_URL as string },
      { enabled: true, level: 'error' },
      { encryptor: new FieldEncryptor(process.env.ENCRYPTION_KEY as string) }
    );
  });

  afterAll(async () => {
    await secondInstance?.disconnect?.();
    await cleanupTestDatabase();
  });

  it('a request first seen by this instance is refused when replayed on another', async () => {
    const { ci, tokens } = await import('../bootstrapper');
    const routesStore = ci.resolve(tokens.HmacNonceStore);
    const other = ttlCacheHmacNonceStore(
      secondInstance,
      'hmac-nonce:reminders:'
    );
    const nonce = `7:default${randomUUID()}`;
    expect(await routesStore.claim(nonce, 60_000)).toBe(true);
    expect(await other.claim(nonce, 60_000)).toBe(false);
  });
});
