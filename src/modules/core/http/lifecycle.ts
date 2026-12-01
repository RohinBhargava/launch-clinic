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
 * On SIGTERM/SIGINT: log, stop taking connections, let in-flight requests
 * finish (up to `graceMs`), close the database pool, and exit.
 */
export function installGracefulShutdown(options: {
  service: string;
  logger: Logger;
  orm?: { close: (force?: boolean) => Promise<void> };
  server?: unknown;
  graceMs?: number;
}) {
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
      options.logger.error('Shutdown failed', {
        service: options.service,
        'error.type': error instanceof Error ? error.name : typeof error,
        'error.message': error instanceof Error ? error.message : String(error),
        'error.stack': error instanceof Error ? error.stack : undefined
      });
      process.exit(1);
    }
  };
  process.once('SIGTERM', () => void stop('SIGTERM'));
  process.once('SIGINT', () => void stop('SIGINT'));
  // Errors nothing caught still reach the service log (and the error alerts).
  process.on('unhandledRejection', (reason) => {
    options.logger.error('Unhandled promise rejection', {
      service: options.service,
      'error.type': reason instanceof Error ? reason.name : typeof reason,
      'error.message': reason instanceof Error ? reason.message : String(reason),
      'error.stack': reason instanceof Error ? reason.stack : undefined
    });
  });
  process.on('uncaughtException', (error) => {
    options.logger.error('Uncaught exception; exiting', {
      service: options.service,
      'error.type': error.name,
      'error.message': error.message,
      'error.stack': error.stack
    });
    void stop('uncaughtException', 1);
  });
}
