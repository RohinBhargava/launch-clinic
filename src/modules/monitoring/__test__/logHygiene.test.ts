import { describe, expect, it, vi } from 'vitest';
import {
  pseudonymousAddress,
  recordSecurityEvent,
  redactSensitiveText,
  reportError,
  safeErrorFields
} from '../telemetry';

const collector = () => {
  const lines: Array<{ level: string; message: string; fields: Record<string, unknown> }> = [];
  const metric = { add: vi.fn(), record: vi.fn() };
  const otel = {
    warn: (message: string, fields: Record<string, unknown>) =>
      lines.push({ level: 'warn', message, fields }),
    error: (message: string, fields: Record<string, unknown>) =>
      lines.push({ level: 'error', message, fields }),
    getMetric: () => metric
  };
  return { otel: otel as never, lines, metric };
};

describe('security events never log a client address or account in clear text', () => {
  it('replaces the IP address with a keyed hash and its network', () => {
    const { otel, lines } = collector();
    recordSecurityEvent(otel, 'auth.sign_in_failed', 'medium', {
      'client.address': '203.0.113.42',
      'auth.reason': 'wrong password for ada@example.com'
    });
    const fields = lines[0].fields;
    expect(JSON.stringify(fields)).not.toContain('203.0.113.42');
    expect(JSON.stringify(fields)).not.toContain('ada@example.com');
    expect(fields['client.network']).toBe('203.0.113.0/24');
    expect(fields['client.address_hash']).toMatch(/^[0-9a-f]{16}$/);
  });

  it('gives the same hash for the same address, so repeated attempts group', () => {
    expect(pseudonymousAddress('198.51.100.7', 'k')['client.address_hash']).toBe(
      pseudonymousAddress('::ffff:198.51.100.7', 'k')['client.address_hash']
    );
  });
});

describe('sensitive fields are redacted before logging', () => {
  it('strips tokens, emails and phone numbers from error text', () => {
    const text = redactSensitiveText(
      'failed for ada@example.com +14155550100 with Bearer abcdefghijklmnop password=hunter2'
    );
    expect(text).not.toMatch(/ada@example\.com|\+14155550100|abcdefghijklmnop|hunter2/);
  });

  it('error fields carry the redacted message and stack, never the raw text', () => {
    const fields = safeErrorFields(new Error('lookup failed for ada@example.com'));
    expect(JSON.stringify(fields)).not.toContain('ada@example.com');
    expect(fields['error.type']).toBe('Error');
  });
});

describe('unhandled errors are reported to the error pipeline', () => {
  it('logs redacted fields and counts the error', () => {
    const { otel, lines, metric } = collector();
    reportError(otel, 'Uncaught exception', new TypeError('bad input ada@example.com'), {
      service: 'test'
    });
    expect(lines[0].level).toBe('error');
    expect(JSON.stringify(lines[0].fields)).not.toContain('ada@example.com');
    expect(metric.add).toHaveBeenCalledWith(1, { 'error.type': 'TypeError' });
  });
});

describe('exceptions recorded on spans', () => {
  it('keep the type and drop personal data from the message and stack', async () => {
    const { redactedException } = await import('../telemetry');
    const error = new Error('lookup failed for jane.doe@example.com at +1 312 555 0101');
    const recorded = redactedException(error);
    expect(recorded.name).toBe('Error');
    expect(recorded.message).not.toContain('jane.doe@example.com');
    expect(recorded.stack ?? '').not.toContain('jane.doe@example.com');
  });
});

describe('calls to a dependency', () => {
  it('fail with a timeout instead of waiting for an answer that does not come', async () => {
    const { measureDependencyCall, DependencyTimeoutError } = await import('../telemetry');
    const { otel } = collector();
    await expect(
      measureDependencyCall(otel, 'payments-gateway', 'status', () => new Promise(() => {}), 20)
    ).rejects.toBeInstanceOf(DependencyTimeoutError);
    await expect(
      measureDependencyCall(otel, 'payments-gateway', 'status', async () => 'ok', 20)
    ).resolves.toBe('ok');
  });
});

describe('a worker poll that keeps failing', () => {
  it('waits longer each time, within a cap, and is given up after a bounded number of failures', async () => {
    const { pollRetryDelayMs, MAX_CONSECUTIVE_POLL_FAILURES } = await import('../telemetry');
    for (let failures = 1; failures <= 12; failures++) {
      const delay = pollRetryDelayMs(failures, 1_000);
      expect(delay).toBeGreaterThanOrEqual(1_000);
      expect(delay).toBeLessThanOrEqual(1_000 + Math.min(60_000, 1_000 * 2 ** failures));
    }
    expect(MAX_CONSECUTIVE_POLL_FAILURES).toBeGreaterThan(0);
    expect(Number.isFinite(MAX_CONSECUTIVE_POLL_FAILURES)).toBe(true);
  });
});

describe('the service logger never writes raw record ids or personal values', () => {
  it('writes record ids as keyed pseudonyms and redacts free text', async () => {
    const { withRequestContext, safeLogFields } = await import('../telemetry');
    const { recordRef } = await import('../recordRef');
    const lines: Array<{ message: unknown; fields: Record<string, unknown> }> = [];
    const logger = withRequestContext({
      info: (message: unknown, fields: Record<string, unknown>) =>
        lines.push({ message, fields })
    });
    logger.info('Checkout started for ada@example.com', {
      orderId: 'ord_8f2c',
      paymentId: 'pay_91ab',
      cartId: 'cart_77',
      cancelledOrderId: 'ord_old',
      organizationId: 'org-1',
      note: 'call +14155550100'
    });
    const written = JSON.stringify(lines);
    for (const raw of ['ord_8f2c', 'pay_91ab', 'cart_77', 'ord_old', 'ada@example.com', '+14155550100']) {
      expect(written).not.toContain(raw);
    }
    expect(lines[0].fields.orderRef).toBe(recordRef('ord_8f2c'));
    expect(lines[0].fields.organizationId).toBe('org-1');
    expect(safeLogFields({ visitId: 'v1' }, 'k')).toEqual({
      visitRef: recordRef('v1', 'k')
    });
  });
});
