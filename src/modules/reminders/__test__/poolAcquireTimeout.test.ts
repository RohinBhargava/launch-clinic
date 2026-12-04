import {
  DATABASE_ACQUIRE_TIMEOUT_MS,
  DATABASE_POOL
} from '@launch-clinic/core';
import {
  cleanupTestDatabase,
  setupTestDatabase,
  TestSetupResult
} from './test-utils';

// The service's database pool (mikro-orm.config.ts) bounds how long a request
// waits for a connection: with every connection checked out, the next one
// fails after DATABASE_ACQUIRE_TIMEOUT_MS instead of queueing forever.
type PoolClient = { release(): void };
type Pool = {
  options: { max: number; connectionTimeoutMillis: number };
  connect(): Promise<PoolClient>;
};

describe('database pool acquire timeout', () => {
  let orm: TestSetupResult['orm'];

  beforeAll(async () => {
    orm = (await setupTestDatabase()).orm;
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  it('fails a request for a connection when the pool stays exhausted', async () => {
    if (!orm) throw new Error('ORM not initialized');
    const pool = (await (
      orm.em.getConnection() as unknown as {
        getNativeClient(): Promise<Pool>;
      }
    ).getNativeClient());
    expect(pool.options.max).toBe(DATABASE_POOL.max);
    expect(pool.options.connectionTimeoutMillis).toBe(
      DATABASE_ACQUIRE_TIMEOUT_MS
    );

    const held: PoolClient[] = [];
    try {
      while (held.length < DATABASE_POOL.max) held.push(await pool.connect());
      const started = Date.now();
      await expect(pool.connect()).rejects.toThrow(/timeout/i);
      const waited = Date.now() - started;
      expect(waited).toBeGreaterThanOrEqual(DATABASE_ACQUIRE_TIMEOUT_MS - 100);
      expect(waited).toBeLessThan(DATABASE_ACQUIRE_TIMEOUT_MS + 5_000);
    } finally {
      held.forEach((client) => client.release());
    }
  });
});
