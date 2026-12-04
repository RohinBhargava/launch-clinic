import type { PlatformEvent } from '@forklaunch/core/http';
import type Stripe from 'stripe';
import { NotFoundError } from '@mikro-orm/core';
import { OrderStatus } from '@forklaunch/interfaces-ecommerce/types';
import { ci, tokens } from '../../bootstrapper';
import { errorFields } from '../../domain/utils/errorFields.util';
import {
  handleStripePaymentFailed,
  handleStripePaymentSucceeded,
  transitionOrderToPaid
} from '../controllers/webhook.controller';
import { recordRef } from '@launch-clinic/monitoring';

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
 * Deliveries can repeat, and can reach two instances at once. Each event id
 * is recorded in the webhook_event table (unique per provider and event id)
 * before it is handled, so every instance sees it: a finished event is
 * skipped, one another instance is still handling is refused so the platform
 * delivers it again later, and one whose handler crashed is handled again.
 */
const PLATFORM_EVENT_PROVIDER = 'stripe-platform';
const IN_PROGRESS_LEASE_MS = 60_000;

export class PlatformEventInProgressError extends Error {
  constructor(eventId: string) {
    super(`Platform event ${eventId} is being handled by another delivery`);
    this.name = 'PlatformEventInProgressError';
  }
}

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);
const paymentServiceFactory = ci.scopedResolver(tokens.PaymentService);
const orderServiceFactory = ci.scopedResolver(tokens.OrderService);
const webhookEventServiceFactory = ci.scopedResolver(
  tokens.WebhookEventService
);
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
      { sessionRef: recordRef(session.id), ...errorFields(error) }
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
        paymentRef: recordRef(payment.id),
        orderRef: recordRef(payment.orderId),
        amountMatches: payment.amountCents === session.amount_total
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
      { orderRef: recordRef(order.id), paymentRef: recordRef(payment.id), sessionRef: recordRef(session.id) }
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
  } catch (error) {
    if (error instanceof NotFoundError) {
      openTelemetryCollector.info('Expired checkout session has no payment', {
        sessionRef: recordRef(session.id)
      });
      return;
    }
    openTelemetryCollector.error('Could not retire an expired checkout payment', {
      sessionRef: recordRef(session.id),
      ...errorFields(error)
    });
    throw error;
  }
}

export async function handle(event: PlatformEvent): Promise<void> {
  const outcome = await webhookEventServiceFactory().beginProcessing({
    provider: PLATFORM_EVENT_PROVIDER,
    providerEventId: event.id,
    eventType: event.type,
    inProgressLeaseMs: IN_PROGRESS_LEASE_MS
  });
  if (outcome === 'already-processed') return;
  if (outcome === 'in-progress') {
    throw new PlatformEventInProgressError(event.id);
  }
  await dispatch(event);
  await webhookEventServiceFactory().markProcessed({
    provider: PLATFORM_EVENT_PROVIDER,
    providerEventId: event.id
  });
}

async function dispatch(event: PlatformEvent): Promise<void> {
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
        if (!(error instanceof NotFoundError)) {
          openTelemetryCollector.error('Could not record a succeeded payment', {
            paymentIntentId: intent.id,
            ...errorFields(error)
          });
          throw error;
        }
        // An intent made by a hosted Checkout page has no record under its
        // own id (the session id is the record): expected, not a failure.
        openTelemetryCollector.debug(
          'payment_intent.succeeded with no payment record — ignored',
          { paymentIntentId: intent.id }
        );
      }
      break;
    }
    case 'payment_intent.payment_failed': {
      const intent = event.data as unknown as Stripe.PaymentIntent;
      try {
        await handleStripePaymentFailed(intent);
      } catch (error) {
        if (!(error instanceof NotFoundError)) {
          openTelemetryCollector.error('Could not record a failed payment', {
            paymentIntentId: intent.id,
            ...errorFields(error)
          });
          throw error;
        }
        openTelemetryCollector.debug(
          'payment_intent.payment_failed with no payment record — ignored',
          { paymentIntentId: intent.id }
        );
      }
      break;
    }
    default:
      break;
  }
}
