import { afterEach, describe, expect, it, vi } from 'vitest';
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
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('reads and charges the same managed key for the authenticated subject', async () => {
    vi.stubEnv('REDIS_KEY_PREFIX', 'app:production:assistant:');
    vi.stubEnv('FORKLAUNCH_REDIS_KEY_PREFIX', 'different:application:');
    const cache = memoryCache();
    const read = vi.spyOn(cache, 'readRecord');
    const write = vi.spyOn(cache, 'putRecord');
    const take = createUserRateLimit(cache, 'agent.tasks', {
      limit: 1,
      windowMs: 60_000
    });
    const key =
      'app:production:assistant:ratelimit:anon:agent.tasks:user-a:write';
    expect((await take({ sub: 'user-a' })).allowed).toBe(true);
    expect((await take({ sub: 'user-a' })).allowed).toBe(false);
    expect(read).toHaveBeenCalledWith(key);
    expect(write).toHaveBeenCalledWith(expect.objectContaining({ key }));
  });

  it('keeps the existing allowance when Redis is unavailable', async () => {
    const cache = memoryCache();
    vi.spyOn(cache, 'putRecord').mockRejectedValue(new Error('disconnected'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const take = createUserRateLimit(cache, 'agent.tasks', {
      limit: 1,
      windowMs: 60_000
    });
    expect((await take({ sub: 'user-a' })).allowed).toBe(true);
    expect((await take({ sub: 'user-a' })).allowed).toBe(true);
  });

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
