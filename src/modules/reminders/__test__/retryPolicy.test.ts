import {
  isRetryable,
  provablyNotSent,
  PermanentJobError,
  ReminderChannelsFailedError
} from '../domain/utils/boundedWorkerConsumer';

const withStatus = (status: number) =>
  Object.assign(new Error(`gateway answered ${status}`), { status });

describe('which reminder failures are retried', () => {
  it.each([
    ['a 503 from the gateway', withStatus(503)],
    ['a 429 from the gateway', withStatus(429)],
    ['a timeout', Object.assign(new Error('slow'), { name: 'TimeoutError' })],
    ['a reset connection', Object.assign(new Error('reset'), { code: 'ECONNRESET' })],
    ['fetch failing to connect', new TypeError('fetch failed')],
    ['visits answering 502', new Error('The visits service answered 502.')]
  ])('retries %s', (_case, error) => {
    expect(isRetryable(error)).toBe(true);
  });

  it.each([
    ['a 422 refusal (suppressed address)', withStatus(422)],
    ['a 400', withStatus(400)],
    ['visits answering 404', new Error('The visits service answered 404.')],
    ['a programming error', new TypeError("Cannot read properties of undefined (reading 'x')")],
    ['an unknown error', new Error('something else')],
    ['a permanent job error', new PermanentJobError('no')]
  ])('dead-letters %s', (_case, error) => {
    expect(isRetryable(error)).toBe(false);
  });

  it('retries a reminder when any failed channel can be retried', () => {
    expect(
      isRetryable(
        new ReminderChannelsFailedError('both failed', [
          withStatus(422),
          withStatus(503)
        ])
      )
    ).toBe(true);
    expect(
      isRetryable(
        new ReminderChannelsFailedError('both failed', [withStatus(422)])
      )
    ).toBe(false);
  });
});

describe('every outbound send has a timeout', () => {
  it('gives up on a send that does not answer within its deadline', async () => {
    const { withDeadline } = await import('../domain/utils/deadline.util');
    const never = new Promise<never>(() => undefined);
    await expect(withDeadline(never, 20, 'SMS gateway')).rejects.toMatchObject({
      name: 'TimeoutError'
    });
  });
});

describe('a channel is sent again only when it provably did not go out', () => {
  it('frees the channel when the connection was never made or the gateway refused', () => {
    expect(
      provablyNotSent(Object.assign(new Error('connect'), { code: 'ECONNREFUSED' }))
    ).toBe(true);
    expect(
      provablyNotSent(
        Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } })
      )
    ).toBe(true);
    expect(provablyNotSent({ status: 429 })).toBe(true);
    expect(provablyNotSent({ status: 422 })).toBe(true);
  });

  it('keeps the channel claimed when the message may have been delivered', () => {
    expect(provablyNotSent({ status: 500 })).toBe(false);
    expect(provablyNotSent({ status: 503 })).toBe(false);
    expect(
      provablyNotSent(Object.assign(new Error('timed out'), { name: 'TimeoutError' }))
    ).toBe(false);
    expect(
      provablyNotSent(Object.assign(new Error('reset'), { code: 'ECONNRESET' }))
    ).toBe(false);
  });
});
