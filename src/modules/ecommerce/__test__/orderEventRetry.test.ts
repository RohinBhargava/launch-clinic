import { describe, expect, it, vi } from 'vitest';
import {
  BoundedRedisWorkerConsumer,
  nextAttemptAt,
  RETRY_BASE_DELAY_MS,
  RETRY_MAX_DELAY_MS
} from '../domain/utils/boundedRedisWorkerConsumer';

describe('order event retry schedule', () => {
  it('waits longer after each failure, with jitter, up to the cap', () => {
    const now = 1_000_000;
    for (let attempt = 1; attempt <= 10; attempt++) {
      const step = Math.min(RETRY_MAX_DELAY_MS, RETRY_BASE_DELAY_MS * 2 ** attempt);
      const at = nextAttemptAt(attempt, now) - now;
      expect(at).toBeGreaterThanOrEqual(step / 2);
      expect(at).toBeLessThanOrEqual(step);
    }
  });

  it('puts a job back untouched when it is not due yet, and requeues failures with a delay', async () => {
    const queue: Array<Record<string, unknown>> = [
      { id: 'later', retryCount: 1, notBefore: Date.now() + 60_000 },
      { id: 'now', retryCount: 0 }
    ];
    const enqueued: Array<Record<string, unknown>> = [];
    const cache = {
      dequeueBatchRecords: vi.fn(async () => queue.splice(0)),
      enqueueBatchRecords: vi.fn(async (_name: string, records: Array<Record<string, unknown>>) => {
        enqueued.push(...records);
      }),
      peekQueueRecords: vi.fn(async () => [])
    };
    const processed: string[] = [];
    const consumer = new BoundedRedisWorkerConsumer(
      'order-events',
      cache as never,
      { pageSize: 10, interval: 1000 } as never,
      (async (events: Array<{ id: string }>) => {
        processed.push(...events.map((event) => event.id));
        return events.map((event) => ({
          value: event,
          error: Object.assign(new Error('upstream unavailable'), { status: 503 })
        }));
      }) as never,
      (async () => undefined) as never,
      { error: () => undefined }
    );

    await (consumer as unknown as { pollOnce: () => Promise<void> }).pollOnce();

    expect(processed).toEqual(['now']);
    const later = enqueued.find((event) => event.id === 'later');
    expect(later).toMatchObject({ retryCount: 1 });
    const retried = enqueued.find((event) => event.id === 'now');
    expect(retried).toMatchObject({ retryCount: 1 });
    expect(retried?.notBefore as number).toBeGreaterThan(Date.now());
  });
});
