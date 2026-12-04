import { isTransientPollError } from '../pollErrors';

describe('isTransientPollError', () => {
  it('retries network, timeout and connection failures', () => {
    expect(
      isTransientPollError(Object.assign(new Error('x'), { code: 'ECONNRESET' }))
    ).toBe(true);
    expect(isTransientPollError(new Error('Connection terminated unexpectedly'))).toBe(true);
    expect(
      isTransientPollError(new Error('timeout exceeded when trying to connect'))
    ).toBe(true);
    expect(isTransientPollError(new Error('Connection is closed.'))).toBe(true);
    const abort = new Error('aborted');
    abort.name = 'TimeoutError';
    expect(isTransientPollError(abort)).toBe(true);
  });

  it('retries Postgres connection, shutdown, deadlock and serialization errors', () => {
    for (const code of ['08006', '57P01', '53300', '40001', '40P01']) {
      expect(isTransientPollError(Object.assign(new Error('db'), { code }))).toBe(
        true
      );
    }
  });

  it('looks through a wrapped cause', () => {
    const wrapped = new Error('poll failed', {
      cause: Object.assign(new Error('x'), { code: 'ETIMEDOUT' })
    });
    expect(isTransientPollError(wrapped)).toBe(true);
  });

  it('does not retry errors that fail the same way every time', () => {
    expect(
      isTransientPollError(
        Object.assign(new Error('relation "x" does not exist'), { code: '42P01' })
      )
    ).toBe(false);
    expect(
      isTransientPollError(
        Object.assign(new Error('permission denied'), { code: '42501' })
      )
    ).toBe(false);
    expect(isTransientPollError(new TypeError("Cannot read properties of undefined"))).toBe(false);
    expect(isTransientPollError(undefined)).toBe(false);
    expect(isTransientPollError('boom')).toBe(false);
  });
});
