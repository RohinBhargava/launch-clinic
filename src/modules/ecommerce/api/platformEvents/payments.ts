import type { PlatformEvent } from '@forklaunch/core/http';
import type Stripe from 'stripe';
import { NotFoundError } from '@mikro-orm/core';
import { ci, tokens } from '../../bootstrapper';
import { errorFields } from '../../domain/utils/errorFields.util';
import {
  handleStripePaymentFailed,
  handleStripePaymentSucceeded,
  checkoutSessionCompleted,
  checkoutSessionExpired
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
const webhookEventServiceFactory = ci.scopedResolver(
  tokens.WebhookEventService
);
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
