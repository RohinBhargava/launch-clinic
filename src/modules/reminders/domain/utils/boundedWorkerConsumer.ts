import type { OpenTelemetryCollector } from '@forklaunch/core/http';
import type {
  WorkerFailureHandler,
  WorkerProcessFunction
} from '@forklaunch/interfaces-worker/types';
import {
  jitteredBackoffMs,
  MAX_CONSECUTIVE_POLL_FAILURES,
  pollRetryDelayMs,
  recordJobOutcome,
  runJobInTraceContext,
  safeErrorFields,
  type Metrics,
  isTransientPollError
} from '@launch-clinic/monitoring';
import type { EntityManager } from '@mikro-orm/core';
import {
  getSuperAdminContext,
  wrapEmWithTenantContext
} from '@forklaunch/core/persistence';
import { RemindersEventRecord } from '../../persistence/entities/remindersEventRecord.entity';

export type BoundedWorkerLimits = {
  /** Attempts before a job is dead-lettered. */
  retries: number;
  /** Pause between polls when the queue is empty. */
  interval: number;
  /** Jobs fetched per poll. */
  batchSize: number;
  /** Jobs processed at the same time. */
  concurrency: number;
  /** First retry delay; doubles each attempt, with full jitter. */
  backoffBaseMs: number;
  /** Longest retry delay. */
  backoffCapMs: number;
};

export const DEFAULT_WORKER_LIMITS: BoundedWorkerLimits = {
  retries: 5,
  interval: 5000,
  batchSize: 25,
  concurrency: 4,
  backoffBaseMs: 30_000,
  backoffCapMs: 30 * 60_000
};

/** An error a retry cannot fix: the job goes straight to the dead-letter set. */
export class PermanentJobError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'PermanentJobError';
  }
}

/** HTTP statuses worth another attempt: rate limiting and server-side failures. */
const TRANSIENT_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
/** Node and fetch error codes for a connection that failed or timed out. */
const TRANSIENT_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EAI_AGAIN',
  'ENOTFOUND',
  'EPIPE',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_SOCKET'
]);

function statusOf(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error) {
    const status = (error as { status: unknown }).status;
    if (typeof status === 'number') return status;
  }
  const match = /\banswered (\d{3})\b/.exec(
    error instanceof Error ? error.message : String(error)
  );
  return match ? Number(match[1]) : undefined;
}

/**
 * Only failures known to be transient are retried: a dropped or timed-out
 * connection, 408/425/429 and 5xx answers. Anything else (a refusal, a
 * validation error, a bug) goes straight to the dead-letter set, where a
 * person can look at it and requeue it.
 */
export function isRetryable(error: unknown): boolean {
  if (error instanceof PermanentJobError) return false;
  if (error instanceof Error) {
    if (error.name === 'AbortError' || error.name === 'TimeoutError')
      return true;
    const code = (error as { code?: unknown }).code;
    const cause = (error as { cause?: { code?: unknown } }).cause;
    if (typeof code === 'string' && TRANSIENT_CODES.has(code)) return true;
    if (typeof cause?.code === 'string' && TRANSIENT_CODES.has(cause.code))
      return true;
    // fetch reports a network failure as `TypeError: fetch failed`.
    if (error instanceof TypeError && /fetch failed/i.test(error.message))
      return true;
  }
  if (error instanceof ReminderChannelsFailedError)
    return error.causes.some(isRetryable);
  const status = statusOf(error);
  return status !== undefined && TRANSIENT_STATUS.has(status);
}

/** Connection failures that happen before a request reaches the gateway. */
const NEVER_CONNECTED_CODES = new Set([
  'ECONNREFUSED',
  'ENOTFOUND',
  'EAI_AGAIN',
  'UND_ERR_CONNECT_TIMEOUT'
]);

/**
 * True only when a failed send cannot have delivered anything: the
 * connection was never made, or the gateway answered with a 4xx refusal
 * (including 429). A 5xx, a timeout or a dropped connection may have
 * delivered the message, so those are not safe to send again.
 */
export function provablyNotSent(error: unknown): boolean {
  if (error instanceof Error) {
    const code = (error as { code?: unknown }).code;
    const cause = (error as { cause?: { code?: unknown } }).cause;
    if (typeof code === 'string' && NEVER_CONNECTED_CODES.has(code))
      return true;
    if (
      typeof cause?.code === 'string' &&
      NEVER_CONNECTED_CODES.has(cause.code)
    )
      return true;
  }
  const status = statusOf(error);
  return status !== undefined && status >= 400 && status < 500;
}

/** Every channel of a reminder failed; retryable when any cause is. */
export class ReminderChannelsFailedError extends Error {
  constructor(
    message: string,
    readonly causes: unknown[]
  ) {
    super(message);
    this.name = 'ReminderChannelsFailedError';
  }
}

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
const PHONE = /\+?\d[\d\s().-]{7,}\d/g;

/** The error kept on a failed job: no addresses or numbers, bounded length. */
export function describeJobError(error: unknown): string {
  const text =
    error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return text
    .replace(EMAIL, '[email]')
    .replace(PHONE, '[number]')
    .slice(0, 500);
}

const QUEUE = 'reminders';

/**
 * Database-backed job consumer with the limits the framework's
 * DatabaseWorkerConsumer does not have: one poll at a time, a bounded batch,
 * bounded concurrency, per-job exponential backoff with jitter, and a
 * dead-letter set for jobs that exhaust their retries or fail permanently.
 */
export class BoundedWorkerConsumer {
  private stopped = false;
  private timer: NodeJS.Timeout | undefined;
  private consecutivePollFailures = 0;

  constructor(
    private readonly em: EntityManager,
    private readonly limits: BoundedWorkerLimits,
    private readonly processEvents: WorkerProcessFunction<RemindersEventRecord>,
    private readonly failureHandler: WorkerFailureHandler<RemindersEventRecord>,
    private readonly otel: OpenTelemetryCollector<Metrics>,
    // What happens when polling has failed too many times in a row: by
    // default the process exits, and its orchestrator starts a fresh one.
    private readonly onGiveUp: () => void = () => process.exit(1)
  ) {}

  private dueFilter(now: Date) {
    return {
      processed: false,
      deadLetteredAt: null,
      retryCount: { $lt: this.limits.retries },
      $or: [{ nextAttemptAt: null }, { nextAttemptAt: { $lte: now } }]
    };
  }

  /**
   * The queue holds every clinic's jobs and the worker serves them all, so
   * polling reads across organizations on purpose: the tenant filter is off
   * and no encryption tenant is bound (job rows carry no encrypted fields).
   * Each job's own work runs under its organization (see worker.ts).
   */
  private queueEm(): EntityManager {
    return wrapEmWithTenantContext(
      getSuperAdminContext(this.em),
      undefined
    ) as EntityManager;
  }

  async peekEvents(): Promise<RemindersEventRecord[]> {
    return this.queueEm().find(
      RemindersEventRecord,
      this.dueFilter(new Date()),
      {
        orderBy: { createdAt: 'ASC' },
        limit: this.limits.batchSize
      }
    ) as Promise<RemindersEventRecord[]>;
  }

  /** Runs one poll: fetch due jobs, process them, record the outcomes. */
  async poll(): Promise<number> {
    const em = this.queueEm();
    const events = (await em.find(
      RemindersEventRecord,
      this.dueFilter(new Date()),
      {
        orderBy: { createdAt: 'ASC' },
        limit: this.limits.batchSize
      }
    )) as RemindersEventRecord[];

    const failures: Awaited<ReturnType<typeof this.processEvents>> = [];
    let next = 0;
    const runOne = async () => {
      while (next < events.length) {
        const event = events[next++];
        const started = performance.now();
        const failed = await runJobInTraceContext(
          QUEUE,
          event.id,
          {
            ...event.traceContext,
            ...(event.correlationId
              ? { correlationId: event.correlationId }
              : {})
          },
          () => this.processEvents([event])
        );
        const outcome = this.settle(event, failed[0]?.error);
        recordJobOutcome(
          this.otel,
          QUEUE,
          outcome,
          performance.now() - started
        );
        failures.push(...failed);
      }
    };
    await Promise.all(
      Array.from(
        { length: Math.min(this.limits.concurrency, events.length) },
        runOne
      )
    );

    if (failures.length > 0) await this.failureHandler(failures);
    await em.flush();
    await this.reportDepth(em);
    return events.length;
  }

  private settle(
    event: RemindersEventRecord,
    error: Error | undefined
  ): 'succeeded' | 'failed' | 'dead_lettered' {
    if (!error) {
      event.nextAttemptAt = null;
      event.lastError = null;
      return 'succeeded';
    }
    event.retryCount += 1;
    event.lastError = describeJobError(error);
    if (!isRetryable(error) || event.retryCount >= this.limits.retries) {
      event.deadLetteredAt = new Date();
      event.nextAttemptAt = null;
      return 'dead_lettered';
    }
    event.nextAttemptAt = new Date(
      Date.now() +
        jitteredBackoffMs(
          event.retryCount,
          this.limits.backoffBaseMs,
          this.limits.backoffCapMs
        )
    );
    return 'failed';
  }

  private async reportDepth(em: EntityManager): Promise<void> {
    const [waiting, deadLettered] = await Promise.all([
      em.count(RemindersEventRecord, {
        processed: false,
        deadLetteredAt: null
      }),
      em.count(RemindersEventRecord, {
        processed: false,
        deadLetteredAt: { $ne: null }
      })
    ]);
    this.otel.getMetric('worker_queue_depth').record(waiting, { queue: QUEUE });
    this.otel
      .getMetric('worker_dead_letter_jobs')
      .record(deadLettered, { queue: QUEUE });
  }

  /** Polls until stopped; the next poll starts only after the last one ended. */
  async start(): Promise<void> {
    const loop = async () => {
      if (this.stopped) return;
      let fetched = 0;
      try {
        fetched = await this.poll();
        this.consecutivePollFailures = 0;
      } catch (error) {
        this.consecutivePollFailures += 1;
        this.otel.error('Reminder worker poll failed', {
          queue: QUEUE,
          consecutiveFailures: this.consecutivePollFailures,
          ...safeErrorFields(error)
        });
        const transient = isTransientPollError(error);
        if (
          !transient ||
          this.consecutivePollFailures >= MAX_CONSECUTIVE_POLL_FAILURES
        ) {
          // A failure that is not transient fails the same way every time:
          // stop now rather than retry it.
          this.otel.error(
            transient
              ? 'Reminder worker giving up after repeated poll failures'
              : 'Reminder worker stopping on a failure a retry cannot fix',
            {
              queue: QUEUE,
              consecutiveFailures: this.consecutivePollFailures
            }
          );
          this.stop();
          this.onGiveUp();
          return;
        }
      }
      if (this.stopped) return;
      // A full batch means more work is waiting: poll again straight away.
      // After a failed poll, wait longer each time (jittered).
      const delay =
        this.consecutivePollFailures > 0
          ? pollRetryDelayMs(this.consecutivePollFailures, this.limits.interval)
          : fetched >= this.limits.batchSize
            ? 0
            : this.limits.interval;
      this.timer = setTimeout(loop, delay);
    };
    await loop();
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
  }
}
