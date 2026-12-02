import { describe, expect, it, vi } from 'vitest';

let current: Record<string, string> = {};
vi.mock('@launch-clinic/monitoring', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@launch-clinic/monitoring')>()),
  outboundRequestHeaders: () => current
}));

describe('evidence engine', () => {
  it('trace context crosses into every evidence lookup', async () => {
    const { evidenceHeaders } = await import('../tools/evidence');
    const headers = evidenceHeaders('evidence-key');

    current = { traceparent: '00-aaaa-bbbb-01', 'x-correlation-id': 'request-1' };
    expect(Object.fromEntries(Object.entries(headers))).toMatchObject({
      authorization: 'Bearer evidence-key',
      traceparent: '00-aaaa-bbbb-01',
      'x-correlation-id': 'request-1'
    });

    // A later lookup, in another task, carries that task's trace.
    current = { traceparent: '00-cccc-dddd-01', 'x-correlation-id': 'request-2' };
    expect(Object.fromEntries(Object.entries(headers))).toMatchObject({
      traceparent: '00-cccc-dddd-01',
      'x-correlation-id': 'request-2'
    });
  });
});
