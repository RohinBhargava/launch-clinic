import { trace } from '@opentelemetry/api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { withRequestContext } from '../telemetry';

const span = (attributes: Record<string, unknown>) =>
  ({
    attributes,
    spanContext: () => ({
      traceId: '0af7651916cd43dd8448eb211c80319c',
      spanId: 'b7ad6b7169203331',
      traceFlags: 1
    })
  }) as unknown as ReturnType<typeof trace.getActiveSpan>;

describe('every log line carries the request id', () => {
  afterEach(() => vi.restoreAllMocks());

  it('adds correlation.id and trace ids to a log call with fields', () => {
    vi.spyOn(trace, 'getActiveSpan').mockReturnValue(
      span({ 'correlation.id': 'req-123' })
    );
    const info = vi.fn();
    withRequestContext({ info }).info('Building claim', { encounterRef: 'e1' });
    expect(info).toHaveBeenCalledWith('Building claim', {
      'correlation.id': 'req-123',
      trace_id: '0af7651916cd43dd8448eb211c80319c',
      span_id: 'b7ad6b7169203331',
      encounterRef: 'e1'
    });
  });

  it('adds them to a log call with no fields', () => {
    vi.spyOn(trace, 'getActiveSpan').mockReturnValue(
      span({ 'correlation.id': 'req-456' })
    );
    const warn = vi.fn();
    withRequestContext({ warn }).warn('IAM authorization lookup failed');
    expect(warn.mock.calls[0][1]).toMatchObject({ 'correlation.id': 'req-456' });
  });

  it('leaves log calls outside a request unchanged and keeps other methods', () => {
    vi.spyOn(trace, 'getActiveSpan').mockReturnValue(undefined);
    const error = vi.fn();
    const getMetric = vi.fn(() => 'metric');
    const logger = withRequestContext({ error, getMetric });
    logger.error('boom', { a: 1 });
    expect(error).toHaveBeenCalledWith('boom', { a: 1 });
    expect(logger.getMetric()).toBe('metric');
  });
});
