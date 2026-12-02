import { jitteredBackoffMs } from '@launch-clinic/monitoring';

/** How many times a background job runs before it is marked failed. */
export const MAX_JOB_ATTEMPTS = 3;
const BASE_DELAY_MS = 15_000;
const MAX_DELAY_MS = 600_000;

/** HTTP statuses worth another attempt: rate limiting and server-side failures. */
const TRANSIENT_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
/** Node, fetch and Postgres codes for a connection, lock or timeout failure. */
const TRANSIENT_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EAI_AGAIN',
  'ENOTFOUND',
  'EPIPE',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_SOCKET',
  '40001',
  '40P01',
  '55P03',
  '57014',
  '53300'
]);

function statusOf(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const candidate =
    (error as { status?: unknown }).status ??
    (error as { statusCode?: unknown }).statusCode ??
    (error as { response?: { status?: unknown } }).response?.status;
  return typeof candidate === 'number' ? candidate : undefined;
}

/**
 * Whether a failure is worth another attempt: a dropped or timed-out
 * connection, a database lock or serialization conflict, 408/425/429 or a
 * 5xx answer. A refusal, a bad request or a bug is not.
 */
export function isTransientFailure(error: unknown): boolean {
  if (error instanceof Error) {
    if (error.name === 'AbortError' || error.name === 'TimeoutError') return true;
    // A dependency call given up by withDeadline (core) after its time limit.
    if (/did not answer within \d+ ms$/.test(error.message)) return true;
    const code = (error as { code?: unknown }).code;
    const causeCode = (error as { cause?: { code?: unknown } }).cause?.code;
    if (typeof code === 'string' && TRANSIENT_CODES.has(code)) return true;
    if (typeof causeCode === 'string' && TRANSIENT_CODES.has(causeCode)) return true;
    if (error instanceof TypeError && /fetch failed/i.test(error.message)) return true;
  }
  const status = statusOf(error);
  return status !== undefined && TRANSIENT_STATUS.has(status);
}

export type RetryDecision =
  | { retry: true; nextAttemptAt: Date }
  | { retry: false; reason: 'permanent' | 'exhausted' };

/**
 * What to do after attempt `attempts` failed with `error`: retry a transient
 * failure after an exponential, jittered delay (capped at 10 minutes) while
 * attempts remain; otherwise stop.
 */
export function decideRetry(
  attempts: number,
  error: unknown,
  now: number = Date.now(),
  maxAttempts: number = MAX_JOB_ATTEMPTS
): RetryDecision {
  if (!isTransientFailure(error)) return { retry: false, reason: 'permanent' };
  if (attempts >= maxAttempts) return { retry: false, reason: 'exhausted' };
  return {
    retry: true,
    nextAttemptAt: new Date(
      now + 5_000 + jitteredBackoffMs(attempts, BASE_DELAY_MS, MAX_DELAY_MS)
    )
  };
}
