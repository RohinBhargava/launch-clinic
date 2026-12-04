/**
 * Connection pool limits shared by every service's database connection.
 *
 * MikroORM hands these to node-postgres (`pg-pool`):
 * - `max` connections per instance (instances x max stays under the
 *   database's connection limit);
 * - `idleTimeoutMillis`: an idle connection is closed after 30 s;
 * - `connectionTimeoutMillis` (a driver option): the acquire timeout. In
 *   pg-pool it bounds both opening a new connection and waiting in the queue
 *   for a free one when all `max` are checked out, so a request on an
 *   exhausted pool fails with "timeout exceeded when trying to connect"
 *   after 5 s instead of hanging.
 */
export const DATABASE_POOL = {
  min: 0,
  max: 10,
  idleTimeoutMillis: 30_000
} as const;

/** How long a request waits for a pooled connection before it fails. */
export const DATABASE_ACQUIRE_TIMEOUT_MS = 5_000;
