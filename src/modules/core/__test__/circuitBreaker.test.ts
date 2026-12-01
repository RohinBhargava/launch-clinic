import { describe, expect, it } from 'vitest';
import { CircuitBreaker, CircuitOpenError } from '../http/circuitBreaker';

describe('a failing dependency is cut off and degraded gracefully', () => {
  it('opens after repeated failures and fails fast without calling', async () => {
    let now = 0;
    let calls = 0;
    const breaker = new CircuitBreaker('iam', {
      failureThreshold: 2,
      resetAfterMs: 1_000,
      now: () => now
    });
    const failing = async () => {
      calls += 1;
      throw new Error('down');
    };
    await expect(breaker.run(failing)).rejects.toThrow('down');
    await expect(breaker.run(failing)).rejects.toThrow('down');
    expect(breaker.currentState).toBe('open');
    await expect(breaker.run(failing)).rejects.toBeInstanceOf(CircuitOpenError);
    expect(calls).toBe(2);

    now = 1_000;
    expect(breaker.currentState).toBe('half-open');
    await expect(breaker.run(async () => 'ok')).resolves.toBe('ok');
    expect(breaker.currentState).toBe('closed');
  });

  it('times out a hung call and serves the fallback', async () => {
    const breaker = new CircuitBreaker('iam', { timeoutMs: 20 });
    const value = await breaker.runOr(
      () => new Promise<string>(() => undefined),
      () => 'fallback'
    );
    expect(value).toBe('fallback');
  });

  it('reopens when the trial call fails', async () => {
    let now = 0;
    const breaker = new CircuitBreaker('iam', {
      failureThreshold: 1,
      resetAfterMs: 10,
      now: () => now
    });
    await breaker.runOr(async () => { throw new Error('x'); }, () => null);
    now = 10;
    await breaker.runOr(async () => { throw new Error('y'); }, () => null);
    expect(breaker.currentState).toBe('open');
  });
});
