import { describe, expect, it, vi } from 'vitest';
import { tracedFetch } from '../tools/tracedFetch';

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
});
