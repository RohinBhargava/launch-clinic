import { outboundRequestHeaders } from '@launch-clinic/monitoring';
import { AsyncLocalStorage } from 'node:async_hooks';
import { PaypalClient } from '@forklaunch/implementation-ecommerce-paypal/services';
import type Stripe from 'stripe';

/**
 * The idempotency key for the provider call a request is about to make.
 *
 * The payment services create the provider's object (a Stripe PaymentIntent,
 * a PayPal order) themselves and take no key. The caller sets the key around
 * the service call with `withIdempotencyKey`, and the provider clients built
 * below send it, so a retried create gets the provider's first answer back
 * instead of opening a second, separately payable object.
 */
const keyStorage = new AsyncLocalStorage<string>();

export function withIdempotencyKey<T>(key: string, fn: () => Promise<T>) {
  return keyStorage.run(key, fn);
}

export function currentIdempotencyKey(): string | undefined {
  return keyStorage.getStore();
}

/**
 * The key for creating a payment for an order. `attempt` is how many payment
 * records the order already has: a retry of the same attempt reuses the key
 * (and so the provider's object), while a new attempt after a failed payment
 * gets a fresh one.
 */
export function paymentIdempotencyKey(payment: {
  orderId: string;
  amountCents: number;
  currency: string;
  attempt: number;
}): string {
  return `payment-${payment.orderId}-${payment.amountCents}-${payment.currency.toLowerCase()}-${payment.attempt}`;
}

/** Runs one provider call, recording its duration and outcome. */
export type MeasureCall = <T>(
  operation: string,
  call: () => Promise<T>
) => Promise<T>;

/**
 * A Stripe client whose PaymentIntent creates carry the current key, and are
 * timed through `measure`.
 */
export function withStripeIdempotency(
  stripe: Stripe,
  measure: MeasureCall
): Stripe {
  return new Proxy(stripe, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver);
      if (property !== 'paymentIntents' || value == null) return value;
      const paymentIntents = value as Stripe['paymentIntents'];
      return new Proxy(paymentIntents, {
        get(intents, name, intentsReceiver) {
          const method = Reflect.get(intents, name, intentsReceiver);
          if (name !== 'create' || typeof method !== 'function') {
            return typeof method === 'function' ? method.bind(intents) : method;
          }
          return (
            params: Stripe.PaymentIntentCreateParams,
            options?: Stripe.RequestOptions
          ) => {
            const key = currentIdempotencyKey();
            return measure('paymentIntents.create', () =>
              method.call(
                intents,
                params,
                key && !options?.idempotencyKey
                  ? { ...options, idempotencyKey: key }
                  : options
              )
            );
          };
        }
      });
    }
  });
}

type PaypalOrder = Awaited<ReturnType<PaypalClient['createOrder']>>;
type PaypalWebhookCheck = Parameters<PaypalClient['verifyWebhookSignature']>[0];

/** No PayPal call may hold a request (or a worker) longer than this. */
export const PAYPAL_TIMEOUT_MS = 15_000;

/**
 * PayPal's client, with every call made through one request helper that sets
 * a timeout (the library's own calls set none), and order creation that sends
 * `PayPal-Request-Id`, PayPal's idempotency header, so a retried create
 * returns the order already made.
 */
export class IdempotentPaypalClient extends PaypalClient {
  private readonly apiBaseUrl: string;
  private readonly credentials: string;

  constructor(
    options: ConstructorParameters<typeof PaypalClient>[0],
    private readonly measure: MeasureCall
  ) {
    super(options);
    this.apiBaseUrl = options.baseUrl.replace(/\/$/, '');
    this.credentials = Buffer.from(
      `${options.clientId}:${options.clientSecret}`
    ).toString('base64');
  }

  /** One PayPal API call, bounded by PAYPAL_TIMEOUT_MS. */
  private request(path: string, init: RequestInit): Promise<Response> {
    return fetch(`${this.apiBaseUrl}${path}`, {
      ...init,
      headers: mergeHeaders(outboundRequestHeaders(), init.headers),
      signal: AbortSignal.timeout(PAYPAL_TIMEOUT_MS)
    });
  }

  private async accessToken(): Promise<string> {
    const res = await this.request('/v1/oauth2/token', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${this.credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: 'grant_type=client_credentials'
    });
    if (!res.ok) throw new Error(`PayPal auth failed (status ${res.status})`);
    const body = (await res.json()) as { access_token?: unknown };
    if (typeof body?.access_token !== 'string') {
      throw new Error('PayPal auth response missing a string access_token field');
    }
    return body.access_token;
  }

  private async order(
    path: string,
    init: RequestInit,
    what: string,
    ref: string
  ): Promise<PaypalOrder> {
    const res = await this.request(path, {
      ...init,
      method: 'POST',
      headers: mergeHeaders(
        {
          Authorization: `Bearer ${await this.accessToken()}`,
          'Content-Type': 'application/json'
        },
        init.headers
      )
    });
    if (!res.ok) throw new Error(`PayPal ${what} failed (status ${res.status})`);
    const body = (await res.json()) as PaypalOrder;
    if (!body || typeof body.id !== 'string') {
      throw new Error(`PayPal ${what} returned an unexpected body (${ref})`);
    }
    return body;
  }

  override async captureOrder(orderId: string): Promise<PaypalOrder> {
    return this.measure('orders.capture', () =>
      this.order(
        `/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
        {},
        'capture',
        `order ${orderId}`
      )
    );
  }

  override async createOrder(params: {
    amountCents: number;
    currency: string;
    referenceId: string;
  }): Promise<PaypalOrder> {
    const key = currentIdempotencyKey();
    return this.measure('orders.create', () =>
      this.order(
        '/v2/checkout/orders',
        {
          headers: key ? { 'PayPal-Request-Id': key } : {},
          body: JSON.stringify({
            intent: 'CAPTURE',
            purchase_units: [
              {
                reference_id: params.referenceId,
                amount: {
                  currency_code: params.currency.toUpperCase(),
                  value: (params.amountCents / 100).toFixed(2)
                }
              }
            ]
          })
        },
        'create order',
        `reference ${params.referenceId}`
      )
    );
  }

  /**
   * Verifies a webhook signature via PayPal's API. Fails closed: any failure,
   * including getting the access token, is an unverified event. A forged
   * webhook must be answered 400, never 500.
   */
  override async verifyWebhookSignature(
    params: PaypalWebhookCheck
  ): Promise<boolean> {
    try {
      return await this.checkWebhookSignature(params);
    } catch {
      return false;
    }
  }

  private async checkWebhookSignature(
    params: PaypalWebhookCheck
  ): Promise<boolean> {
    const res = await this.request('/v1/notifications/verify-webhook-signature', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${await this.accessToken()}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        transmission_id: params.transmissionId,
        transmission_time: params.transmissionTime,
        cert_url: params.certUrl,
        auth_algo: params.authAlgo,
        transmission_sig: params.transmissionSig,
        webhook_id: params.webhookId,
        webhook_event: params.webhookEvent
      })
    });
    if (!res.ok) return false;
    const body = (await res.json()) as { verification_status?: unknown };
    return body?.verification_status === 'SUCCESS';
  }
}

/** Headers from each source in turn; a later source wins for the same name. */
function mergeHeaders(
  ...sources: Array<HeadersInit | undefined>
): Headers {
  const merged = new Headers();
  for (const source of sources)
    if (source) new Headers(source).forEach((value, key) => merged.set(key, value));
  return merged;
}
