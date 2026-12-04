import type { TtlCache } from '@forklaunch/core/cache';
import type { WorkerConsumer } from '@forklaunch/interfaces-worker/interfaces';
import type {
  WorkerEventEntity,
  WorkerFailureHandler,
  WorkerProcessFunction
} from '@forklaunch/interfaces-worker/types';
import type { RedisWorkerOptions } from '@forklaunch/implementation-worker-redis/types';
import {
  MAX_CONSECUTIVE_POLL_FAILURES,
  pollRetryDelayMs,
  safeErrorFields,
  isTransientPollError
} from '@launch-clinic/monitoring';

type PollLogger = {
  error: (message: string, ...args: unknown[]) => void;
};

/**
 * A failed event is re-queued while its retryCount is at most this (five
 * attempts in all); after that it stays only in order_event_record.
 */
export const MAX_REQUEUED_RETRY_COUNT = 3;

/** Postgres error codes for a failure that a later attempt can get past. */
const TRANSIENT_SQLSTATES = new Set([
  '40001', // serialization failure
  '40P01', // deadlock detected
  '55P03', // lock not available
  '57014', // statement timeout / query canceled
  '53300', // too many connections
  '57P01', // admin shutdown
  '57P03' // cannot connect now
]);
/** Node network error codes for a dropped or timed-out connection. */
const TRANSIENT_NETWORK_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EAI_AGAIN',
  'EPIPE',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_SOCKET'
]);
const TRANSIENT_HTTP_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

/**
 * Only failures known to be transient are retried: a lost or refused
 * connection, a timeout, a deadlock or serialization conflict, a busy
 * database, or a 408/425/429/5xx answer. Anything else (a missing order, a
 * validation error, a bug) is dead-lettered on its first failure.
 */
export function isTransientJobError(error: unknown): boolean {
  for (
    let current: unknown = error, depth = 0;
    current && typeof current === 'object' && depth < 4;
    current = (current as { cause?: unknown }).cause, depth++
  ) {
    const fields = current as {
      name?: unknown;
      code?: unknown;
      status?: unknown;
      statusCode?: unknown;
    };
    if (fields.name === 'AbortError' || fields.name === 'TimeoutError')
      return true;
    if (
      fields.name === 'ConnectionException' ||
      fields.name === 'DeadlockException' ||
      fields.name === 'LockWaitTimeoutException'
    )
      return true;
    if (typeof fields.code === 'string') {
      if (TRANSIENT_SQLSTATES.has(fields.code)) return true;
      if (TRANSIENT_NETWORK_CODES.has(fields.code)) return true;
      if (fields.code.startsWith('08')) return true; // connection exception class
    }
    const status =
      typeof fields.status === 'number' ? fields.status : fields.statusCode;
    if (typeof status === 'number' && TRANSIENT_HTTP_STATUS.has(status))
      return true;
  }
  return false;
}

/** Whether a failed event goes back on the queue for another attempt. */
export function shouldRequeue(
  event: { retryCount: number },
  error: unknown
): boolean {
  return (
    event.retryCount <= MAX_REQUEUED_RETRY_COUNT && isTransientJobError(error)
  );
}

/** First retry after about this long; each later one waits twice as long. */
export const RETRY_BASE_DELAY_MS = 5_000;
/** No retry waits longer than this. */
export const RETRY_MAX_DELAY_MS = 5 * 60_000;

/** When a job that failed for the `retryCount`-th time may run again. */
export function nextAttemptAt(retryCount: number, now = Date.now()): number {
  const ceiling = Math.min(
    RETRY_MAX_DELAY_MS,
    RETRY_BASE_DELAY_MS * 2 ** Math.max(0, retryCount)
  );
  // Half fixed, half random: never sooner than half the step, spread out so
  // jobs that failed together do not all come back at once.
  return now + Math.floor(ceiling / 2 + Math.random() * (ceiling / 2));
}

type Scheduled = { notBefore?: number };

/**
 * Same queue protocol as the framework's RedisWorkerConsumer, but the poll
 * loop waits for each batch to finish before the next one (no overlapping
 * polls), adds jitter to the interval, backs off up to a minute while polls
 * keep failing instead of leaving the error unhandled, and schedules each
 * retry of a job with exponential backoff and jitter (`notBefore`): a job
 * dequeued before its time goes back on the queue untouched.
 */
export class BoundedRedisWorkerConsumer<
  EventEntity extends WorkerEventEntity,
  Options extends RedisWorkerOptions
> implements WorkerConsumer<EventEntity> {
  private stopped = false;
  private consecutiveFailures = 0;

  constructor(
    private readonly queueName: string,
    private readonly cache: TtlCache,
    private readonly options: Options,
    private readonly processEvents: WorkerProcessFunction<EventEntity>,
    private readonly failureHandler: WorkerFailureHandler<EventEntity>,
    private readonly logger: PollLogger,
    // What happens when polling has failed too many times in a row: by
    // default the process exits, and its orchestrator starts a fresh one.
    private readonly onGiveUp: () => void = () => process.exit(1)
  ) {}

  async peekEvents(): Promise<EventEntity[]> {
    return this.cache.peekQueueRecords<EventEntity>(
      this.queueName,
      this.options.pageSize
    );
  }

  private async pollOnce(): Promise<void> {
    const events = (
      await this.cache.dequeueBatchRecords<EventEntity>(
        this.queueName,
        this.options.pageSize
      )
    ).filter((event) => event != null);
    if (events.length === 0) return;
    const now = Date.now();
    const notYet = events.filter(
      (event) => ((event as EventEntity & Scheduled).notBefore ?? 0) > now
    );
    const due = events.filter((event) => !notYet.includes(event));
    if (notYet.length > 0) {
      await this.cache.enqueueBatchRecords(this.queueName, notYet);
    }
    if (due.length === 0) return;
    const failed = await this.processEvents(due);
    await this.failureHandler(failed);
    const retry = failed
      .filter(
        (failure) =>
          failure.value != null && shouldRequeue(failure.value, failure.error)
      )
      .map((failure) => ({
        ...failure.value,
        retryCount: failure.value.retryCount + 1,
        notBefore: nextAttemptAt(failure.value.retryCount + 1)
      }));
    if (retry.length > 0) {
      await this.cache.enqueueBatchRecords(this.queueName, retry);
    }
  }

  async start(): Promise<void> {
    const loop = async () => {
      while (!this.stopped) {
        try {
          await this.pollOnce();
          this.consecutiveFailures = 0;
        } catch (error) {
          this.consecutiveFailures += 1;
          this.logger.error('Order event poll failed', {
            queue: this.queueName,
            consecutiveFailures: this.consecutiveFailures,
            ...safeErrorFields(error)
          });
          const transient = isTransientPollError(error);
          if (
            !transient ||
            this.consecutiveFailures >= MAX_CONSECUTIVE_POLL_FAILURES
          ) {
            // A failure that is not transient fails the same way every time:
            // stop now rather than retry it.
            this.logger.error(
              transient
                ? 'Order event worker giving up after repeated poll failures'
                : 'Order event worker stopping on a failure a retry cannot fix',
              {
                queue: this.queueName,
                consecutiveFailures: this.consecutiveFailures
              }
            );
            this.stopped = true;
            this.onGiveUp();
            return;
          }
        }
        const wait =
          this.consecutiveFailures > 0
            ? pollRetryDelayMs(this.consecutiveFailures, this.options.interval)
            : this.options.interval +
              Math.floor(Math.random() * (this.options.interval / 5));
        await new Promise((resolve) => setTimeout(resolve, wait));
      }
    };
    void loop();
  }

  stop(): void {
    this.stopped = true;
  }
}
