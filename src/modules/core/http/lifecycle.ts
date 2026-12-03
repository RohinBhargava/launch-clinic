import { createHash } from 'node:crypto';
type Logger = {
  info: (message: string, ...args: unknown[]) => void;
  error: (message: string, ...args: unknown[]) => void;
};
type ClosableOrm = {
  em: { getConnection: () => { execute: (sql: string) => Promise<unknown> } };
  close: (force?: boolean) => Promise<void>;
};
type ClosableServer = { close: (callback?: (error?: Error) => void) => unknown };
type JsonResponse = {
  status: (code: number) => JsonResponse;
  json: (body: unknown) => unknown;
  setHeader?: (name: string, value: string) => unknown;
};

/** Rejects when `work` has not settled within `ms`. */
export function withDeadline<T>(work: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    work,
    new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`${what} did not answer within ${ms} ms`)),
        ms
      );
    })
  ]).finally(() => clearTimeout(timer));
}
const withTimeout = withDeadline;

let shuttingDown = false;
/** True once a shutdown signal arrived; readiness then reports not ready. */
export const isShuttingDown = () => shuttingDown;

/**
 * Readiness: 200 when the database answers within `timeoutMs`, 503 otherwise.
 * Liveness stays the framework's `/health`, which checks nothing, so a slow
 * database takes an instance out of the load balancer without restarting it.
 */
export function readinessHandler(options: {
  service: string;
  orm: ClosableOrm;
  checks?: Record<string, () => Promise<unknown>>;
  timeoutMs?: number;
}) {
  const timeoutMs = options.timeoutMs ?? 2_000;
  const checks: Record<string, () => Promise<unknown>> = {
    database: () => options.orm.em.getConnection().execute('select 1'),
    ...options.checks
  };
  return async (_req: unknown, res: JsonResponse) => {
    const results: Record<string, 'ok' | 'failing'> = {};
    await Promise.all(
      Object.entries(checks).map(async ([name, check]) => {
        try {
          await withTimeout(check(), timeoutMs, name);
          results[name] = 'ok';
        } catch {
          results[name] = 'failing';
        }
      })
    );
    const ready =
      !shuttingDown && Object.values(results).every((status) => status === 'ok');
    res.setHeader?.('Cache-Control', 'no-store');
    res.status(ready ? 200 : 503).json({
      service: options.service,
      status: shuttingDown ? 'shutting down' : ready ? 'ready' : 'not ready',
      checks: results
    });
  };
}

/**
 * What may be logged about an error without its message text (which can
 * quote request data): its type, a fingerprint of the message to group
 * repeats, and the code locations from its stack.
 */
export function errorShape(error: unknown): Record<string, string | undefined> {
  const err = error instanceof Error ? error : new Error(String(error));
  const frames = (err.stack ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('at '))
    .slice(0, 30)
    .join('\n');
  return {
    'error.type': err.name,
    'error.fingerprint': createHash('sha256').update(err.message).digest('hex').slice(0, 16),
    'error.stack': frames || undefined
  };
}

/**
 * On SIGTERM/SIGINT: log, stop taking connections, let in-flight requests
 * finish (up to `graceMs`), close the database pool, and exit.
 */
export function installGracefulShutdown(options: {
  service: string;
  logger: Logger;
  orm?: { close: (force?: boolean) => Promise<void> };
  server?: unknown;
  graceMs?: number;
  /**
   * Reports an error nothing else handled (for example monitoring's
   * reportError, which also records it on a span and counts it). Without one,
   * the error is logged without its message text.
   */
  report?: (
    message: string,
    error: unknown,
    context: Record<string, string | number | boolean | undefined>
  ) => void;
}) {
  const report =
    options.report ??
    ((message: string, error: unknown, context: Record<string, string | number | boolean | undefined>) =>
      options.logger.error(message, { ...context, ...errorShape(error) }));
  const graceMs = options.graceMs ?? 10_000;
  let stopping = false;
  const stop = async (signal: string, exitCode = 0) => {
    if (stopping) return;
    stopping = true;
    shuttingDown = true;
    options.logger.info('Shutting down', { service: options.service, signal });
    const deadline = setTimeout(() => {
      options.logger.error('Shutdown took too long; exiting', {
        service: options.service,
        graceMs
      });
      process.exit(1);
    }, graceMs);
    deadline.unref();
    try {
      const server = (await options.server) as ClosableServer | undefined;
      if (server && typeof server.close === 'function') {
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
      await options.orm?.close();
      options.logger.info('Shutdown complete', { service: options.service });
      process.exit(exitCode);
    } catch (error) {
      report('Shutdown failed', error, { service: options.service });
      process.exit(1);
    }
  };
  process.once('SIGTERM', () => void stop('SIGTERM'));
  process.once('SIGINT', () => void stop('SIGINT'));
  // Errors nothing caught still reach the service log (and the error alerts).
  process.on('unhandledRejection', (reason) => {
    report('Unhandled promise rejection', reason, { service: options.service });
  });
  process.on('uncaughtException', (error) => {
    report('Uncaught exception; exiting', error, { service: options.service });
    void stop('uncaughtException', 1);
  });
}
