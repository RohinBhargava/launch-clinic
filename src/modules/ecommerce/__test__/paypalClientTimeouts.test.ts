import { afterEach, describe, expect, it, vi } from 'vitest';
import { IdempotentPaypalClient } from '../domain/utils/idempotencyKey.util';

// The PayPal library's own calls set no timeout; every call this app makes
// to PayPal goes through IdempotentPaypalClient, which bounds each request.
describe('IdempotentPaypalClient', () => {
  afterEach(() => vi.unstubAllGlobals());

  const client = () =>
    new IdempotentPaypalClient(
      {
        clientId: 'id',
        clientSecret: 'secret',
        baseUrl: 'https://api-m.sandbox.paypal.com/'
      },
      (_operation, call) => call()
    );

  const stubFetch = () => {
    const fetch = vi.fn(async (url: string) => {
      if (url.endsWith('/v1/oauth2/token'))
        return new Response(JSON.stringify({ access_token: 'token' }));
      if (url.endsWith('/verify-webhook-signature'))
        return new Response(JSON.stringify({ verification_status: 'SUCCESS' }));
      return new Response(JSON.stringify({ id: 'ORDER-1', status: 'COMPLETED' }));
    });
    vi.stubGlobal('fetch', fetch);
    return fetch;
  };

  it('sets a timeout on every request: token, create, capture and webhook check', async () => {
    const fetch = stubFetch();
    const paypal = client();
    await paypal.createOrder({ amountCents: 1250, currency: 'usd', referenceId: 'r1' });
    await paypal.captureOrder('ORDER-1');
    expect(
      await paypal.verifyWebhookSignature({
        transmissionId: 't',
        transmissionTime: 'now',
        transmissionSig: 's',
        certUrl: 'https://api.paypal.com/cert',
        authAlgo: 'SHA256withRSA',
        webhookId: 'w',
        webhookEvent: {}
      })
    ).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(6);
    for (const [, init] of fetch.mock.calls as unknown as Array<[string, RequestInit]>) {
      expect(init.signal).toBeInstanceOf(AbortSignal);
    }
    expect(fetch.mock.calls[3][0]).toBe(
      'https://api-m.sandbox.paypal.com/v2/checkout/orders/ORDER-1/capture'
    );
  });

  // Found by the platform's pentest probes: a forged webhook whose check could
  // not get a PayPal token crashed the route with a 500.
  it('treats a failed token request as an unverified webhook, not an error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{"error":"invalid_client"}', { status: 401 }))
    );
    await expect(
      client().verifyWebhookSignature({
        transmissionId: 't',
        transmissionTime: 'now',
        transmissionSig: 'forged',
        certUrl: 'https://api.paypal.com/cert',
        authAlgo: 'SHA256withRSA',
        webhookId: 'w',
        webhookEvent: {}
      })
    ).resolves.toBe(false);
  });
});
