/**
 * Whether a failed worker poll is worth retrying.
 *
 * A poll fails transiently when a dependency is briefly unreachable or busy:
 * the network dropped, a connection timed out or was reset, Postgres is
 * restarting, out of connections, or chose this transaction as a
 * serialization or deadlock victim. Waiting and polling again fixes those.
 * Anything else (a missing table or column, a bad query, a permission error,
 * a bug) fails the same way every time, so a worker that sees one stops at
 * once and its process is restarted, instead of retrying a write that cannot
 * succeed.
 */
const TRANSIENT_NODE_CODES = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ECONNABORTED',
  'ETIMEDOUT',
  'EPIPE',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ENOTFOUND',
  'EAI_AGAIN',
  'ERR_SOCKET_CLOSED'
]);

// Postgres SQLSTATEs: connection exceptions (08xxx), operator intervention
// (57P01–57P03: shutdown, crash, cannot connect now), too many connections
// (53300), serialization failure (40001), deadlock (40P01), lock not
// available (55P03), query canceled by statement timeout (57014).
const TRANSIENT_SQLSTATES = new Set([
  '40001',
  '40P01',
  '53300',
  '55P03',
  '57014',
  '57P01',
  '57P02',
  '57P03'
]);

const TRANSIENT_MESSAGE =
  /timeout|timed out|connection (?:terminated|refused|reset|closed|is closed)|socket hang up|the database system is (?:starting|shutting)|too many clients|ECONNRESET|ECONNREFUSED|ETIMEDOUT/i;

const TRANSIENT_NAMES = new Set([
  'TimeoutError',
  'AbortError',
  'ConnectionException',
  'ReadOnlyException',
  'LockWaitTimeoutException',
  'DeadlockException'
]);

export function isTransientPollError(error: unknown, depth = 0): boolean {
  if (error == null || typeof error !== 'object' || depth > 5) return false;
  const e = error as {
    code?: unknown;
    sqlState?: unknown;
    name?: unknown;
    message?: unknown;
    cause?: unknown;
    errors?: unknown;
  };
  const code = typeof e.code === 'string' ? e.code : undefined;
  const sqlState = typeof e.sqlState === 'string' ? e.sqlState : code;
  if (code && TRANSIENT_NODE_CODES.has(code)) return true;
  if (sqlState && (sqlState.startsWith('08') || TRANSIENT_SQLSTATES.has(sqlState)))
    return true;
  if (typeof e.name === 'string' && TRANSIENT_NAMES.has(e.name)) return true;
  if (typeof e.message === 'string' && TRANSIENT_MESSAGE.test(e.message))
    return true;
  if (Array.isArray(e.errors) && e.errors.some((inner) => isTransientPollError(inner, depth + 1)))
    return true;
  return isTransientPollError(e.cause, depth + 1);
}
