import { describe, expect, it } from 'vitest';
import type { TtlCache } from '@forklaunch/core/cache';
import { createUserRateLimit } from '../http/userRateLimit';

/** An in-memory TtlCache, enough for the framework's RateLimiter. */
function memoryCache(): TtlCache {
  const store = new Map<string, unknown>();
  return {
    putRecord: async ({ key, value }: { key: string; value: unknown }) => {
      store.set(key, value);
    },
    readRecord: async (key: string) => {
      if (!store.has(key)) throw new Error('missing');
      return { key, value: store.get(key), ttlMilliseconds: 0 };
    },
    deleteRecord: async (key: string) => {
      store.delete(key);
    },
    peekRecord: async (key: string) => store.has(key)
  } as unknown as TtlCache;
}

describe('per-user rate limit for model-backed tasks', () => {
  it('lets a user through up to the limit, then refuses with a retry time', async () => {
    const take = createUserRateLimit(memoryCache(), 'agent.tasks', {
      limit: 2,
      windowMs: 60_000
    });
    const session = { sub: 'user-a' };
    expect(await take(session)).toEqual({ allowed: true });
    expect(await take(session)).toEqual({ allowed: true });
    const third = await take(session);
    expect(third.allowed).toBe(false);
    if (!third.allowed) expect(third.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('counts each user separately, by the verified session subject', async () => {
    const take = createUserRateLimit(memoryCache(), 'agent.tasks', {
      limit: 1,
      windowMs: 60_000
    });
    expect((await take({ sub: 'user-a' })).allowed).toBe(true);
    expect((await take({ sub: 'user-a' })).allowed).toBe(false);
    expect((await take({ sub: 'user-b' })).allowed).toBe(true);
  });
});
