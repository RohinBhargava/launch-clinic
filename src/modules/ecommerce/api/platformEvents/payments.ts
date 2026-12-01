import type { PlatformEvent } from '@forklaunch/core/http';
import type Stripe from 'stripe';
import { OrderStatus } from '@forklaunch/interfaces-ecommerce/types';
import { ci, tokens } from '../../bootstrapper';
import {
  handleStripePaymentFailed,
  handleStripePaymentSucceeded,
  transitionOrderToPaid
} from '../controllers/webhook.controller';

/**
 * Stripe events for this instance's connected account, relayed by the
 * ForkLaunch platform after it verified Stripe's signature (`forklaunch infra
 * add <service> payments`).
 *
 *   event.id    the Stripe event id (stable across redeliveries)
 *   event.type  the Stripe event type: checkout.session.completed,
 *               payment_intent.succeeded, account.updated, …
 *   event.data  the event's object (a Checkout Session, a PaymentIntent, …)
 *
 * This is where an order becomes PAID when payments run through the gateway:
 * Stripe's webhooks go to the platform, not to this service's own
 * /webhook/stripe route, so without these cases no order would ever leave
 * PENDING. Both kinds of payment end in the same step the direct webhook
 * uses (transitionOrderToPaid: mark paid, queue the stock decrement, clear
 * the cart).
 *
 * Deliveries can repeat. Every step below is safe to run twice (a payment
 * already SUCCEEDED and an order already past PENDING are left alone), and
 * the in-memory set only saves the work within one process.
 */
const processed = new Set<string>();

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);
const paymentServiceFactory = ci.scopedResolver(tokens.PaymentService);
const orderServiceFactory = ci.scopedResolver(tokens.OrderService);
const PLATFORM_GATEWAY_URL = ci.resolve(tokens.PLATFORM_GATEWAY_URL);

async function checkoutSessionCompleted(
  session: Stripe.Checkout.Session
): Promise<void> {
  if (session.payment_status !== 'paid') {
    // Completed but not yet paid (a delayed payment method): the order waits.
    return;
  }
  let payment;
  try {
    payment = await paymentServiceFactory().confirmPayment({
      providerRef: session.id
    });
  } catch (error) {
    // Not a session this shop opened (a payment link, another feature).
    openTelemetryCollector.warn(
      'checkout.session.completed for a session with no payment record — ignored',
      { sessionId: session.id, error }
    );
    return;
  }
  // The local gateway mock does not add up `price_data` lines, so its
  // sessions always say amount_total 0. Stripe itself never reports a paid
  // session of 0 for an order with a price, and the real gateway is https,
  // so this exception cannot be reached outside local development.
  const mockTotal =
    session.amount_total === 0 &&
    !session.livemode &&
    (PLATFORM_GATEWAY_URL ?? '').startsWith('http://');
  if (
    (payment.amountCents !== session.amount_total && !mockTotal) ||
    payment.currency !== session.currency
  ) {
    openTelemetryCollector.error(
      'Checkout session amount/currency does not match the payment record; order NOT marked paid',
      {
        paymentId: payment.id,
        orderId: payment.orderId,
        storedAmountCents: payment.amountCents,
        eventAmountCents: session.amount_total
      }
    );
    return;
  }
  const order = await orderServiceFactory().getOrder({ id: payment.orderId });
  if (order.status === OrderStatus.CANCELLED) {
    // The shop closes a replaced order's page (retireCheckoutPage), so this
    // should not happen. If it does, money was taken for nothing: say so
    // loudly instead of quietly doing nothing.
    openTelemetryCollector.error(
      'A cancelled order was paid for — it needs a refund',
      { orderId: order.id, paymentId: payment.id, sessionId: session.id }
    );
    return;
  }
  await transitionOrderToPaid(payment.orderId);
}

async function checkoutSessionExpired(
  session: Stripe.Checkout.Session
): Promise<void> {
  try {
    await paymentServiceFactory().failPayment({ providerRef: session.id });
  } catch {
    // No record for it: nothing to retire.
  }
}

export async function handle(event: PlatformEvent): Promise<void> {
  if (processed.has(event.id)) return;
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      await checkoutSessionCompleted(
        event.data as unknown as Stripe.Checkout.Session
      );
      break;
    case 'checkout.session.expired':
      await checkoutSessionExpired(
        event.data as unknown as Stripe.Checkout.Session
      );
      break;
    // The service-to-service checkout (POST /checkout) pays with a
    // PaymentIntent; through the gateway its events arrive here too.
    case 'payment_intent.succeeded': {
      const intent = event.data as unknown as Stripe.PaymentIntent;
      try {
        await handleStripePaymentSucceeded(intent);
      } catch (error) {
        // An intent made by a hosted Checkout page has no record under its
        // own id (the session id is the record): expected, not a failure.
        openTelemetryCollector.debug(
          'payment_intent.succeeded with no payment record — ignored',
          { paymentIntentId: intent.id, error }
        );
      }
      break;
    }
    case 'payment_intent.payment_failed': {
      const intent = event.data as unknown as Stripe.PaymentIntent;
      try {
        await handleStripePaymentFailed(intent);
      } catch {
        // As above.
      }
      break;
    }
    default:
      break;
  }
  processed.add(event.id);
}
