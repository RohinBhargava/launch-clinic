import { describe, expect, it } from 'vitest';
import {
  decideRetry,
  isTransientFailure,
  MAX_JOB_ATTEMPTS
} from '../domain/utils/jobRetry.util';

const httpError = (status: number) => Object.assign(new Error(`answered ${status}`), { status });

describe('background jobs retry only safe failures, with backoff, and stop', () => {
  it('retries transient failures: timeouts, dropped connections, 429 and 5xx', () => {
    expect(isTransientFailure(Object.assign(new Error('t'), { name: 'TimeoutError' }))).toBe(true);
    expect(isTransientFailure(Object.assign(new Error('reset'), { code: 'ECONNRESET' }))).toBe(true);
    expect(isTransientFailure(new TypeError('fetch failed'))).toBe(true);
    expect(isTransientFailure(httpError(429))).toBe(true);
    expect(isTransientFailure(httpError(503))).toBe(true);
    expect(isTransientFailure(Object.assign(new Error('deadlock'), { code: '40P01' }))).toBe(true);
    expect(isTransientFailure(new Error('model gateway did not answer within 60000 ms'))).toBe(true);
  });

  it('does not retry refusals, bad requests or bugs', () => {
    expect(decideRetry(1, httpError(400))).toEqual({ retry: false, reason: 'permanent' });
    expect(decideRetry(1, httpError(401))).toEqual({ retry: false, reason: 'permanent' });
    expect(decideRetry(1, new RangeError('bug'))).toEqual({ retry: false, reason: 'permanent' });
  });

  it('waits longer after each attempt, with jitter, capped at ten minutes', () => {
    const now = 1_000_000;
    for (let attempt = 1; attempt < MAX_JOB_ATTEMPTS; attempt += 1) {
      const decision = decideRetry(attempt, httpError(503), now);
      expect(decision.retry).toBe(true);
      if (!decision.retry) return;
      const delay = decision.nextAttemptAt.getTime() - now;
      expect(delay).toBeGreaterThanOrEqual(5_000);
      expect(delay).toBeLessThanOrEqual(5_000 + Math.min(600_000, 15_000 * 2 ** attempt));
    }
  });

  it('stops after the last attempt', () => {
    expect(decideRetry(MAX_JOB_ATTEMPTS, httpError(503))).toEqual({
      retry: false,
      reason: 'exhausted'
    });
  });
});
