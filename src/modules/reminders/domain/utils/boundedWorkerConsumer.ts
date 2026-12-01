import type { OpenTelemetryCollector } from '@forklaunch/core/http';
import type {
  WorkerFailureHandler,
  WorkerProcessFunction
} from '@forklaunch/interfaces-worker/types';
import {
  jitteredBackoffMs,
  recordJobOutcome,
  runJobInTraceContext,
  type Metrics
} from '@launch-clinic/monitoring';
import type { EntityManager } from '@mikro-orm/core';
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

const PERMANENT_STATUS = /\b(400|401|403|404|409|410|422)\b/;

/** Transient failures (network, timeouts, 5xx, 429) are retried; the rest are not. */
export function isRetryable(error: unknown): boolean {
  if (error instanceof PermanentJobError) return false;
  if (error instanceof TypeError || error instanceof SyntaxError) {
    // fetch reports network failures as TypeError
    return error instanceof TypeError;
  }
  const message = error instanceof Error ? error.message : String(error);
  return !PERMANENT_STATUS.test(message);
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

  constructor(
    private readonly em: EntityManager,
    private readonly limits: BoundedWorkerLimits,
    private readonly processEvents: WorkerProcessFunction<RemindersEventRecord>,
    private readonly failureHandler: WorkerFailureHandler<RemindersEventRecord>,
    private readonly otel: OpenTelemetryCollector<Metrics>
  ) {}

  private dueFilter(now: Date) {
    return {
      processed: false,
      deadLetteredAt: null,
      retryCount: { $lt: this.limits.retries },
      $or: [{ nextAttemptAt: null }, { nextAttemptAt: { $lte: now } }]
    };
  }

  async peekEvents(): Promise<RemindersEventRecord[]> {
    return this.em
      .fork()
      .find(RemindersEventRecord, this.dueFilter(new Date()), {
        orderBy: { createdAt: 'ASC' },
        limit: this.limits.batchSize
      }) as Promise<RemindersEventRecord[]>;
  }

  /** Runs one poll: fetch due jobs, process them, record the outcomes. */
  async poll(): Promise<number> {
    const em = this.em.fork();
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
          event.traceContext,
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
      } catch (error) {
        this.otel.error('Reminder worker poll failed', {
          queue: QUEUE,
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined
        });
      }
      if (this.stopped) return;
      // A full batch means more work is waiting: poll again straight away.
      const delay = fetched >= this.limits.batchSize ? 0 : this.limits.interval;
      this.timer = setTimeout(loop, delay);
    };
    await loop();
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
  }
}
