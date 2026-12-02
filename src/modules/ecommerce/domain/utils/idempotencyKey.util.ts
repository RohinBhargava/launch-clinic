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

/**
 * PayPal's client with order creation that sends `PayPal-Request-Id`, PayPal's
 * idempotency header, so a retried create returns the order already made.
 */
export class IdempotentPaypalClient extends PaypalClient {
  private readonly apiBaseUrl: string;

  constructor(
    options: ConstructorParameters<typeof PaypalClient>[0],
    private readonly measure: MeasureCall
  ) {
    super(options);
    this.apiBaseUrl = options.baseUrl.replace(/\/$/, '');
  }

  override async captureOrder(orderId: string): Promise<PaypalOrder> {
    return this.measure('orders.capture', () => super.captureOrder(orderId));
  }

  override async createOrder(params: {
    amountCents: number;
    currency: string;
    referenceId: string;
  }): Promise<PaypalOrder> {
    return this.measure('orders.create', () => this.createOrderOnce(params));
  }

  private async createOrderOnce(params: {
    amountCents: number;
    currency: string;
    referenceId: string;
  }): Promise<PaypalOrder> {
    const key = currentIdempotencyKey();
    if (!key) return super.createOrder(params);
    const accessToken = await (
      this as unknown as { getAccessToken(): Promise<string> }
    ).getAccessToken();
    const res = await fetch(`${this.apiBaseUrl}/v2/checkout/orders`, {
      method: 'POST',
      headers: {
        ...outboundRequestHeaders(),
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'PayPal-Request-Id': key
      },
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
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) {
      throw new Error(`PayPal create order failed (status ${res.status})`);
    }
    const body = (await res.json()) as PaypalOrder;
    if (!body || typeof body.id !== 'string') {
      throw new Error(
        `PayPal create order returned an unexpected body (reference ${params.referenceId})`
      );
    }
    return body;
  }
}
