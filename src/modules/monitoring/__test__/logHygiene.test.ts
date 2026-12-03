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
