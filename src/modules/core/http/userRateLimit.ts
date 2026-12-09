import type { TtlCache } from '@forklaunch/core/cache';
import { RateLimiter } from '@forklaunch/core/http';
import { serviceRedisPrefix } from '../auth/serviceNoncePrefix';

/**
 * How often one signed-in user may start a model-backed task. Demo sandboxes
 * also have their own, smaller, allowance (core/demo/aiAllowance.ts); this
 * limit applies to every user, so a script with a valid session cannot run
 * the model without bound.
 */
export const AI_TASK_RATE_LIMIT = { limit: 30, windowMs: 10 * 60_000 } as const;

export const AI_TASK_RATE_LIMITED =
  'You have started a lot of assistant tasks in the last few minutes. Wait a little and try again.';

export type UserRateLimitResult =
  { allowed: true } | { allowed: false; retryAfterSeconds: number };

type Limiter = Pick<RateLimiter, 'check'>;

/**
 * A per-user rate limit for one route, kept in the service's Redis cache
 * through the framework's RateLimiter (sliding window). The key is the
 * verified session's user id (`sub`), never a request field. If the cache is
 * unreachable the framework limiter lets the request through.
 */
export function createUserRateLimit(
  cache: TtlCache,
  route: string,
  policy: { limit: number; windowMs: number } = AI_TASK_RATE_LIMIT,
  limiter: Limiter = new RateLimiter(cache),
  now: () => number = Date.now
) {
  return async (session: unknown): Promise<UserRateLimitResult> => {
    const subject =
      session && typeof session === 'object'
        ? (session as { sub?: unknown }).sub
        : undefined;
    // Protected routes reject a request without a session before this runs.
    if (typeof subject !== 'string' || !subject) return { allowed: true };
    const key = RateLimiter.buildKey({
      tenantId: null,
      route,
      userId: subject,
      operationType: 'write'
    });
    const result = await limiter.check(
      serviceRedisPrefix(key),
      policy.limit,
      policy.windowMs
    );
    if (result.allowed) return { allowed: true };
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((result.resetAt - now()) / 1000))
    };
  };
}
