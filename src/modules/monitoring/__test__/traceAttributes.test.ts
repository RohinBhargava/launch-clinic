import { describe, expect, it } from 'vitest';
import {
  correlationIdGuard,
  routeLabel,
  safeCorrelationId
} from '../telemetry';

describe('trace attributes exclude sensitive values', () => {
  it('records a caller-supplied request id only when it looks like an id', () => {
    expect(safeCorrelationId('1ab1000c-9227-421f-8bf3-c8c1d4d3cce9')).toBe(
      '1ab1000c-9227-421f-8bf3-c8c1d4d3cce9'
    );
    expect(safeCorrelationId('ada@example.com')).toBeUndefined();
    expect(safeCorrelationId('Bearer eyJhbGciOiJIUzI1NiJ9.e30.x')).toBeUndefined();
    expect(safeCorrelationId('x'.repeat(200))).toBeUndefined();
    expect(safeCorrelationId(undefined)).toBeUndefined();
  });

  it('names a route without the values in its path', () => {
    expect(routeLabel('/reset-password/9f8a7c6b5d4e3f2a1b0c9d8e')).toBe(
      'reset-password/:param'
    );
    expect(routeLabel('/verify-email/ada@example.com')).toBe('verify-email/:param');
    expect(routeLabel('/two-factor/verify-totp')).toBe('two-factor/verify-totp');
    expect(routeLabel('/organization/get-full-organization')).toBe(
      'organization/get-full-organization'
    );
  });

  it('replaces a caller-supplied request id that is not an id everywhere the framework copied it', () => {
    const attributes: Record<string, string> = {};
    const headers: Record<string, string> = {};
    const req = {
      headers: { 'x-correlation-id': 'ada@example.com' } as Record<
        string,
        string | string[] | undefined
      >,
      context: {
        correlationId: 'ada@example.com',
        span: {
          setAttribute: (key: string, value: string) => {
            attributes[key] = value;
          }
        }
      }
    };
    attributes['correlation.id'] = 'ada@example.com';
    let called = false;
    correlationIdGuard()(
      req,
      { setHeader: (name: string, value: string) => (headers[name] = value) },
      () => {
        called = true;
      }
    );
    expect(called).toBe(true);
    const replacement = req.context.correlationId;
    expect(replacement).not.toContain('@');
    expect(safeCorrelationId(replacement)).toBe(replacement);
    expect(attributes['correlation.id']).toBe(replacement);
    expect(headers['x-correlation-id']).toBe(replacement);
    expect(req.headers['x-correlation-id']).toBe(replacement);
  });

  it('keeps a caller-supplied request id that looks like an id', () => {
    const id = '1ab1000c-9227-421f-8bf3-c8c1d4d3cce9';
    const req = {
      headers: { 'x-correlation-id': id } as Record<
        string,
        string | string[] | undefined
      >,
      context: { correlationId: id }
    };
    const headers: Record<string, string> = {};
    correlationIdGuard()(
      req,
      { setHeader: (name: string, value: string) => (headers[name] = value) },
      () => undefined
    );
    expect(req.context.correlationId).toBe(id);
    expect(headers).toEqual({});
  });
});
