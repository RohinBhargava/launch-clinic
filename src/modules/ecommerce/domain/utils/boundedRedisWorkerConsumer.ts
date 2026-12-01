import type { TtlCache } from '@forklaunch/core/cache';
import type { WorkerConsumer } from '@forklaunch/interfaces-worker/interfaces';
import type {
  WorkerEventEntity,
  WorkerFailureHandler,
  WorkerProcessFunction
} from '@forklaunch/interfaces-worker/types';
import type { RedisWorkerOptions } from '@forklaunch/implementation-worker-redis/types';
import { jitteredBackoffMs } from '@launch-clinic/monitoring';

type PollLogger = {
  error: (message: string, ...args: unknown[]) => void;
};

/**
 * A failed event is re-queued while its retryCount is at most this (five
 * attempts in all); after that it stays only in order_event_record.
 */
export const MAX_REQUEUED_RETRY_COUNT = 3;

/**
 * Same queue protocol as the framework's RedisWorkerConsumer, but the poll
 * loop waits for each batch to finish before the next one (no overlapping
 * polls), adds jitter to the interval, and backs off up to a minute while
 * polls keep failing instead of leaving the error unhandled.
 */
export class BoundedRedisWorkerConsumer<
  EventEntity extends WorkerEventEntity,
  Options extends RedisWorkerOptions
> implements WorkerConsumer<EventEntity>
{
  private stopped = false;
  private consecutiveFailures = 0;

  constructor(
    private readonly queueName: string,
    private readonly cache: TtlCache,
    private readonly options: Options,
    private readonly processEvents: WorkerProcessFunction<EventEntity>,
    private readonly failureHandler: WorkerFailureHandler<EventEntity>,
    private readonly logger: PollLogger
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
    const failed = await this.processEvents(events);
    await this.failureHandler(failed);
    const retry = failed
      .map((event) => event.value)
      .filter((event) => event != null && event.retryCount <= MAX_REQUEUED_RETRY_COUNT)
      .map((event) => ({ ...event, retryCount: event.retryCount + 1 }));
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
            error: error instanceof Error ? error.message : String(error),
            stack: error instanceof Error ? error.stack : undefined
          });
        }
        const wait =
          this.options.interval +
          (this.consecutiveFailures > 0
            ? jitteredBackoffMs(this.consecutiveFailures, 1_000, 60_000)
            : Math.floor(Math.random() * (this.options.interval / 5)));
        await new Promise((resolve) => setTimeout(resolve, wait));
      }
    };
    void loop();
  }

  stop(): void {
    this.stopped = true;
  }
}
