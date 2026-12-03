import { describe, expect, it, vi } from 'vitest';
import { SERVICE_CALL_TIMEOUT_MS, tracedFetch } from '../tools/tracedFetch';

describe('assistant calls to other services forward the request id and time out', () => {
  it('adds a deadline and keeps the caller headers', async () => {
    const base = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response('{}'));
    await tracedFetch(base as unknown as typeof fetch)('https://visits.test/visits', {
      headers: { authorization: 'Bearer t' }
    });
    const init = base.mock.calls[0][1] as RequestInit;
    const headers = new Headers(init.headers);
    expect(headers.get('authorization')).toBe('Bearer t');
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('keeps the deadline even when the caller passes its own signal', async () => {
    vi.useFakeTimers();
    try {
      const base = vi.fn(
        (_input: RequestInfo | URL, init?: RequestInit) =>
          new Promise<Response>((_, reject) =>
            init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))
          )
      );
      const caller = new AbortController();
      const pending = tracedFetch(base as unknown as typeof fetch)('https://visits.test/visits', {
        signal: caller.signal
      });
      const outcome = expect(pending).rejects.toMatchObject({ name: 'TimeoutError' });
      await vi.advanceTimersByTimeAsync(SERVICE_CALL_TIMEOUT_MS + 1);
      await outcome;
      expect(caller.signal.aborted).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
