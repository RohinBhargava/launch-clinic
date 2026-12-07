/**
 * The shop as a signed-in person's browser uses it.
 *
 * Every other route of this service is service-to-service (HMAC): it trusts
 * its caller with any cart or order id. These few routes are the part a web
 * page may call directly, with the session token IAM issued
 * (`Authorization: Bearer <token>`): read the catalog, and keep the caller's
 * own cart. They never take a cart id: the cart belongs to the user in the
 * verified token (see ShopCartService).
 *
 * Paying works the same way. `POST /shop/checkout` turns the caller's own cart
 * into an order with the same code the service-to-service `POST /checkout`
 * uses (checkoutOrder.ts), then sends the shopper to Stripe's hosted Checkout
 * page. The service-to-service route answers with a PaymentIntent secret for a
 * card form in the page; a card form needs the Stripe account's publishable
 * key, and a service that reaches Stripe through the ForkLaunch gateway holds
 * no Stripe key of any kind, so the browser route uses the hosted page, which
 * needs none.
 *
 * One order still has one live payment. The hosted page's session id (`cs_…`)
 * is stored as the Payment's providerRef, exactly where a PaymentIntent id
 * (`pi_…`) would go, so the module's "one PENDING payment per order" index
 * guards both kinds, and a second click on Pay gets the same page back.
 */

import {
  array,
  boolean,
  handlers,
  number,
  optional,
  PLATFORM_ADMIN_ROLES,
  PLATFORM_VIEWER_ROLES,
  schemaValidator,
  string,
  MAX_CART_LINES,
  MAX_ITEM_QUANTITY
} from '../../schema';
import { UniqueConstraintViolationException } from '@mikro-orm/core';
import { InstanceGatewayRequestError } from '@forklaunch/core/http';
import { OrderSchemas } from '../../domain/schemas';
import { Order } from '../../persistence/entities/order.entity';
import { resolveCheckoutOrder } from './checkoutOrder';
import { CartValidationError } from '@forklaunch/implementation-ecommerce-base/services';
import { CatalogPageSchema } from '../../domain/schemas/catalog.schema';
import { CartMapper } from '../../domain/mappers/cart.mappers';
import { ci, tokens } from '../../bootstrapper';
import { errorFields } from '../../domain/utils/errorFields.util';
import {
  InvalidCatalogCursorError,
  loadCatalogPage
} from './product.controller';
import {
  measureDependencyCall,
  recordBusinessEvent,
  recordRef
} from '@launch-clinic/monitoring';
import {
  isSandboxShopper,
  SANDBOX_CHECKOUT_OFF
} from '../../domain/utils/demoSandboxCheckout.util';

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);
const cartServiceFactory = ci.scopedResolver(tokens.CartService);
const shopCartServiceFactory = ci.scopedResolver(tokens.ShopCartService);
const orderServiceFactory = ci.scopedResolver(tokens.OrderService);
const variantServiceFactory = ci.scopedResolver(tokens.VariantService);
const paymentServiceFactory = ci.scopedResolver(tokens.PaymentService);
const paymentOrderLookupServiceFactory = ci.scopedResolver(
  tokens.PaymentOrderLookupService
);
const stripeClient = ci.resolve(tokens.StripeClient);
const paymentsClient = ci.resolve(tokens.PaymentsClient);
const JWKS_PUBLIC_KEY_URL = ci.resolve(tokens.JWKS_PUBLIC_KEY_URL);
const CORS_ORIGINS = (process.env.CORS_ORIGINS ?? '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// Anyone signed in to the clinic may shop (roles come from IAM).
const auth = {
  jwt: { jwksPublicKeyUrl: JWKS_PUBLIC_KEY_URL },
  allowedRoles: PLATFORM_VIEWER_ROLES
};

// Setting up where the clinic's card payments are paid out is for the
// clinic's owners and admins only.
const ownerAuth = {
  jwt: { jwksPublicKeyUrl: JWKS_PUBLIC_KEY_URL },
  allowedRoles: PLATFORM_ADMIN_ROLES
};

// The user the verified session token belongs to.
function userIdOf(req: { session?: { sub?: string } }): string | undefined {
  return req.session?.sub;
}

export const shopCatalog = handlers.get(
  schemaValidator,
  '/catalog',
  {
    name: 'Shop Catalog',
    access: 'protected',
    summary: 'Products with their variants and stock, one page at a time',
    auth,
    query: {
      title: optional(string.max(200)),
      limit: optional(number),
      offset: optional(number),
      after: optional(string.max(200))
    },
    responses: { 200: CatalogPageSchema, 400: string, 401: string }
  },
  async (req, res) => {
    try {
      res.status(200).json(await loadCatalogPage(req.query));
    } catch (error) {
      if (error instanceof InvalidCatalogCursorError) {
        res.status(400).send(error.message);
        return;
      }
      throw error;
    }
  }
);

export const shopGetCart = handlers.get(
  schemaValidator,
  '/cart',
  {
    name: 'Shop Get Cart',
    access: 'protected',
    summary: "The signed-in user's cart (opened empty on first use)",
    auth,
    responses: { 200: CartMapper.schema, 401: string }
  },
  async (req, res) => {
    const userId = userIdOf(req);
    if (!userId) {
      res.status(401).send('Sign in to use the cart.');
      return;
    }
    const id = await shopCartServiceFactory().openCartId(userId);
    res.status(200).json(await cartServiceFactory().getCart({ id }));
  }
);

export const shopAddCartItem = handlers.post(
  schemaValidator,
  '/cart/items',
  {
    name: 'Shop Add Cart Item',
    access: 'protected',
    summary: "Adds an item to the signed-in user's cart",
    auth,
    body: {
      variantId: string.max(64),
      quantity: number
    },
    responses: { 200: CartMapper.schema, 400: string, 401: string }
  },
  async (req, res) => {
    const userId = userIdOf(req);
    if (!userId) {
      res.status(401).send('Sign in to use the cart.');
      return;
    }
    const cartId = await shopCartServiceFactory().openCartId(userId);
    const current = await cartServiceFactory().getCart({ id: cartId });
    if (
      current.items.length >= MAX_CART_LINES &&
      !current.items.some((item) => item.variantId === req.body.variantId)
    ) {
      res.status(400).send(`A cart holds at most ${MAX_CART_LINES} different items.`);
      return;
    }
    if (req.body.quantity > MAX_ITEM_QUANTITY) {
      res.status(400).send(`At most ${MAX_ITEM_QUANTITY} of one item.`);
      return;
    }
    try {
      res
        .status(200)
        .json(await cartServiceFactory().addItem({ cartId, ...req.body }));
    } catch (error) {
      if (error instanceof CartValidationError) {
        openTelemetryCollector.warn('Invalid cart item quantity', {
          cartRef: recordRef(cartId),
          variantRef: recordRef(req.body.variantId),
          ...errorFields(error)
        });
        res.status(400).send(error.message);
        return;
      }
      throw error;
    }
  }
);

export const shopRemoveCartItem = handlers.delete(
  schemaValidator,
  '/cart/items/:variantId',
  {
    name: 'Shop Remove Cart Item',
    access: 'protected',
    summary: "Removes an item from the signed-in user's cart",
    auth,
    params: { variantId: string.max(64) },
    responses: { 200: CartMapper.schema, 401: string }
  },
  async (req, res) => {
    const userId = userIdOf(req);
    if (!userId) {
      res.status(401).send('Sign in to use the cart.');
      return;
    }
    const cartId = await shopCartServiceFactory().openCartId(userId);
    res.status(200).json(
      await cartServiceFactory().removeItem({
        cartId,
        variantId: req.params.variantId
      })
    );
  }
);

export const shopClearCart = handlers.delete(
  schemaValidator,
  '/cart',
  {
    name: 'Shop Clear Cart',
    access: 'protected',
    summary: "Empties the signed-in user's cart",
    auth,
    responses: { 200: CartMapper.schema, 401: string }
  },
  async (req, res) => {
    const userId = userIdOf(req);
    if (!userId) {
      res.status(401).send('Sign in to use the cart.');
      return;
    }
    const id = await shopCartServiceFactory().openCartId(userId);
    await cartServiceFactory().clearCart({ id });
    res.status(200).json(await cartServiceFactory().getCart({ id }));
  }
);

// ---- paying ---------------------------------------------------------------

const CHECKOUT_CURRENCY = 'usd';
/** A hosted Checkout page's id. Stored as Payment.providerRef. */
const CHECKOUT_SESSION_PREFIX = 'cs_';

/**
 * The clinic sells over the counter: nothing is shipped, so shipping is 0 and
 * this address is only the place of sale that tax is worked out for. It is the
 * demo clinic's made-up front desk, not anything about the shopper.
 */
const PICKUP_ADDRESS = {
  name: 'Clinic front desk (pick up)',
  line1: '100 Maple Street',
  city: 'Chicago',
  state: 'IL',
  postalCode: '60601',
  country: 'US'
};

const NOT_SET_UP =
  'Payments are not set up for this clinic yet. An owner can set them up from the shop page.';

/**
 * The page Stripe sends the shopper back to. It is never taken on trust from
 * the body: it must be on the site the request itself came from (the
 * browser-set Origin or Referer header), or on a site this service already
 * allows (CORS_ORIGINS). Otherwise a crafted request could have Stripe hand a
 * paying shopper to someone else's page.
 */
function returnPage(req: {
  headers: Record<string, string | string[] | undefined>;
  body: { returnUrl: string };
}): string | undefined {
  if (!URL.canParse(req.body.returnUrl)) return undefined;
  const wanted = new URL(req.body.returnUrl);
  if (wanted.protocol !== 'https:' && wanted.protocol !== 'http:') {
    return undefined;
  }
  const allowed = new Set(CORS_ORIGINS);
  for (const name of ['origin', 'referer']) {
    const value = req.headers[name];
    // A header that is not a URL names no site to allow.
    if (typeof value !== 'string' || !URL.canParse(value)) continue;
    allowed.add(new URL(value).origin);
  }
  if (!allowed.has(wanted.origin)) return undefined;
  // Keep the path, drop any query or fragment the caller sent.
  return `${wanted.origin}${wanted.pathname}`;
}

/** `ready:false` with a sentence, for every way payments can be unavailable. */
async function paymentsStatus(sandbox = false): Promise<{
  ready: boolean;
  reason?: string;
  requirementsDue?: string[];
}> {
  const key = ci.resolve(tokens.STRIPE_API_KEY);
  if (sandbox && key) {
    return /^(sk|rk)_test_/.test(key)
      ? { ready: true }
      : { ready: false, reason: 'The demo needs a Stripe sandbox key.' };
  }
  const payments = paymentsClient;
  if (!payments) {
    // No gateway settings: a developer's own Stripe test key, or nothing.
    return ci.resolve(tokens.STRIPE_API_KEY)
      ? { ready: true }
      : { ready: false, reason: 'Payments are not switched on for this app.' };
  }
  try {
    const status = await measureDependencyCall(
      openTelemetryCollector,
      'payments-gateway',
      'status',
      () => payments.status()
    );
    if (status.chargesEnabled) return { ready: true };
    return {
      ready: false,
      reason: status.requirementsDue.length
        ? 'Stripe still needs a few details before this clinic can take payments.'
        : 'This clinic has not finished setting up payments.',
      requirementsDue: status.requirementsDue
    };
  } catch (error) {
    if (error instanceof InstanceGatewayRequestError) {
      openTelemetryCollector.warn('Payments status was refused', {
        status: error.status,
        ...errorFields(error)
      });
      return {
        ready: false,
        reason:
          error.status === 409 || error.status === 404
            ? 'This clinic has not set up payments yet.'
            : 'We could not check payments just now. Try again in a minute.'
      };
    }
    throw error;
  }
}

export const shopPaymentsStatus = handlers.get(
  schemaValidator,
  '/payments/status',
  {
    name: 'Shop Payments Status',
    access: 'protected',
    summary: 'Whether this clinic can take card payments yet',
    auth,
    responses: {
      200: {
        ready: boolean,
        reason: optional(string),
        requirementsDue: optional(array(string))
      },
      401: string
    }
  },
  async (req, res) => {
    res.status(200).json(await paymentsStatus(isSandboxShopper(req)));
  }
);

export const shopPaymentsOnboardingLink = handlers.post(
  schemaValidator,
  '/payments/onboarding-link',
  {
    name: 'Shop Payments Onboarding Link',
    access: 'protected',
    summary:
      "A single-use link to Stripe's own sign-up form for this clinic's payments (owners and admins)",
    auth: ownerAuth,
    body: { returnUrl: string.max(2048) },
    responses: {
      200: { url: string },
      400: string,
      401: string,
      403: string,
      502: string
    }
  },
  async (req, res) => {
    if (isSandboxShopper(req)) {
      res.status(400).send(SANDBOX_CHECKOUT_OFF);
      return;
    }
    const page = returnPage(req);
    if (!page) {
      res.status(400).send('returnUrl must be a page on this website.');
      return;
    }
    const payments = paymentsClient;
    if (!payments) {
      res.status(502).send('Payments are not switched on for this app.');
      return;
    }
    try {
      const { url } = await measureDependencyCall(
        openTelemetryCollector,
        'payments-gateway',
        'onboardingLink',
        () =>
          payments.onboardingLink({
            returnUrl: `${page}#/shop?payments=done`,
            refreshUrl: `${page}#/shop?payments=again`
          })
      );
      res.status(200).json({ url });
    } catch (error) {
      if (error instanceof InstanceGatewayRequestError) {
        openTelemetryCollector.warn('Onboarding link was refused', {
          status: error.status,
          ...errorFields(error)
        });
        res.status(502).send('Stripe sign-up could not be started. Try again.');
        return;
      }
      throw error;
    }
  }
);

/**
 * Closes the hosted page of an order that was replaced, so nobody can pay for
 * it, and marks its payment record failed. Best effort: a page that cannot be
 * closed is logged, and the paid-order step ignores a cancelled order anyway.
 */
async function retireCheckoutPage(orderId: string): Promise<void> {
  const stale =
    await paymentOrderLookupServiceFactory().findPendingPaymentByOrderId(
      orderId
    );
  if (!stale?.providerRef.startsWith(CHECKOUT_SESSION_PREFIX)) return;
  try {
    await measureDependencyCall(
      openTelemetryCollector,
      'stripe',
      'checkout.sessions.expire',
      () => stripeClient.checkout.sessions.expire(stale.providerRef)
    );
  } catch (error) {
    openTelemetryCollector.warn(
      "A replaced order's Checkout page could not be closed",
      { orderRef: recordRef(orderId), ...errorFields(error) }
    );
  }
  await paymentServiceFactory().failPayment({ providerRef: stale.providerRef });
}

export const shopCheckout = handlers.post(
  schemaValidator,
  '/checkout',
  {
    name: 'Shop Checkout',
    access: 'protected',
    summary:
      "Turns the signed-in user's cart into an order and returns Stripe's hosted page to pay for it",
    auth,
    body: { returnUrl: string.max(2048) },
    responses: {
      200: {
        order: OrderSchemas.OrderSchema,
        // Absent when the order turned out to be paid already.
        url: optional(string)
      },
      400: string,
      401: string,
      409: string,
      502: string
    }
  },
  async (req, res) => {
    const userId = userIdOf(req);
    if (!userId) {
      res.status(401).send('Sign in to pay.');
      return;
    }
    const page = returnPage(req);
    if (!page) {
      res.status(400).send('returnUrl must be a page on this website.');
      return;
    }
    const sandbox = isSandboxShopper(req);
    const status = await paymentsStatus(sandbox);
    if (!status.ready) {
      // Before any order exists: a clinic that cannot be paid opens no orders.
      res.status(409).send(status.reason ?? NOT_SET_UP);
      return;
    }

    const cartId = await shopCartServiceFactory().openCartId(userId);
    // This route leaves the cart filled until the order is paid, so an empty
    // cart here is simply an empty cart, never "the order already took it".
    const cart = await cartServiceFactory().getCart({ id: cartId });
    if (!cart.items.length) {
      res.status(400).send('Your cart is empty.');
      return;
    }
    const resolved = await resolveCheckoutOrder({
      cartId,
      shippingAddress: PICKUP_ADDRESS,
      pickup: true,
      keepCartUntilPaid: true
    });
    if (!resolved.ok) {
      res.status(resolved.status).send(resolved.message);
      return;
    }
    const { order } = resolved;
    if (sandbox) {
      await ci.scopedResolver(tokens.EntityManager)().nativeUpdate(
        Order, { id: order.id }, { sandboxCheckout: true }
      );
    }

    // The basket changed, so the old order was cancelled and replaced. Its
    // page on Stripe would still take money for an order that no longer
    // exists: close it and retire its payment record.
    if (resolved.replacedOrderId) {
      await retireCheckoutPage(resolved.replacedOrderId);
    }

    // Resume the page this order already has, if it has one.
    const resume = async (existing: { providerRef: string }) => {
      if (!existing.providerRef.startsWith(CHECKOUT_SESSION_PREFIX)) {
        // A PaymentIntent opened through the service-to-service route. Two
        // live payments for one order is the one thing this must never do.
        return { conflict: true as const };
      }
      const session = await measureDependencyCall(
        openTelemetryCollector,
        'stripe',
        'checkout.sessions.retrieve',
        () => stripeClient.checkout.sessions.retrieve(existing.providerRef)
      );
      if (sandbox && session.livemode !== false) {
        throw new Error('A demo shopper requires a Stripe test session.');
      }
      if (session.status === 'open' && session.url) {
        return { url: session.url };
      }
      if (session.status === 'complete') {
        // Paid; the event that marks the order has not arrived yet.
        return { paid: true as const };
      }
      // Expired without being paid: retire it so a new page can be opened.
      await paymentServiceFactory().failPayment({
        providerRef: existing.providerRef
      });
      return { expired: existing.providerRef };
    };

    try {
      let retired: string | undefined;
      const existing =
        await paymentOrderLookupServiceFactory().findPendingPaymentByOrderId(
          order.id
        );
      if (existing) {
        const resumed = await resume(existing);
        if ('conflict' in resumed) {
          res
            .status(409)
            .send('This order is already being paid for another way.');
          return;
        }
        if ('url' in resumed || 'paid' in resumed) {
          res.status(200).json({
            order,
            url: 'url' in resumed ? resumed.url : undefined
          });
          return;
        }
        retired = resumed.expired;
      }

      // One line per item, named from the variant, plus tax. The lines are
      // only what the shopper reads on Stripe's page: if they ever failed to
      // add up to the order's own total, charge the total as one line rather
      // than a different amount.
      const variants = await variantServiceFactory().listVariants({
        ids: [...new Set(order.items.map((item) => item.variantId))]
      });
      const titleById = new Map(
        variants.map((variant) => [variant.id, variant.title])
      );
      const lines = order.items.map((item) => ({
        quantity: item.quantity,
        price_data: {
          currency: CHECKOUT_CURRENCY,
          unit_amount: item.unitPriceCents,
          product_data: { name: titleById.get(item.variantId) ?? 'Item' }
        }
      }));
      if (order.taxCents > 0) {
        lines.push({
          quantity: 1,
          price_data: {
            currency: CHECKOUT_CURRENCY,
            unit_amount: order.taxCents,
            product_data: { name: 'Sales tax' }
          }
        });
      }
      const linesTotal = lines.reduce(
        (sum, line) => sum + line.quantity * line.price_data.unit_amount,
        0
      );
      const session = await measureDependencyCall(
        openTelemetryCollector,
        'stripe',
        'checkout.sessions.create',
        () =>
          stripeClient.checkout.sessions.create(
            {
              mode: 'payment',
              line_items:
                linesTotal === order.totalCents
                  ? lines
                  : [
                      {
                        quantity: 1,
                        price_data: {
                          currency: CHECKOUT_CURRENCY,
                          unit_amount: order.totalCents,
                          product_data: { name: 'Clinic shop order' }
                        }
                      }
                    ],
              // An opaque id and nothing else: Stripe signs no BAA, so nothing
              // about the shopper or the clinic's patients goes to it.
              metadata: { orderId: order.id },
              client_reference_id: order.id,
              success_url: `${page}#/shop?paid=1`,
              cancel_url: `${page}#/shop?cancelled=1`
            },
            // A double-clicked Pay sends this twice at once. The key makes Stripe
            // answer both with the same page; `retired` changes it after an
            // expired page so a fresh one can be made.
            {
              idempotencyKey: `shop-checkout-${order.id}-${retired ?? 'first'}`
            }
          )
      );
      if (sandbox && session.livemode !== false) {
        throw new Error('A demo shopper requires a Stripe test session.');
      }
      if (!session.url) {
        throw new Error('Stripe returned a Checkout session with no url');
      }

      try {
        // The same Payment row a PaymentIntent would get, with the session id
        // as providerRef. basePaymentService writes the row only; the Stripe
        // service's own createPayment would open a PaymentIntent as well.
        await paymentServiceFactory().basePaymentService.createPayment(
          {
            orderId: order.id,
            amountCents: order.totalCents,
            currency: CHECKOUT_CURRENCY
          },
          undefined,
          session
        );
      } catch (error) {
        if (!(error instanceof UniqueConstraintViolationException)) {
          throw error;
        }
        // The other half of a double click got there first. With the
        // idempotency key honoured, both halves hold the same page and there
        // is nothing more to do. If they hold different pages (the local
        // mock ignores the key), this one must not stay open: nothing records
        // it, so paying on it would take money for no order. Close it and
        // hand back the page that was recorded.
        const winner =
          await paymentOrderLookupServiceFactory().findPendingPaymentByOrderId(
            order.id
          );
        if (!winner) throw error;
        openTelemetryCollector.info(
          'Concurrent shop checkout — using the page that was recorded first',
          { orderRef: recordRef(order.id) }
        );
        if (winner.providerRef !== session.id) {
          await measureDependencyCall(
            openTelemetryCollector,
            'stripe',
            'checkout.sessions.expire',
            () => stripeClient.checkout.sessions.expire(session.id)
          );
          const recorded = await measureDependencyCall(
            openTelemetryCollector,
            'stripe',
            'checkout.sessions.retrieve',
            () => stripeClient.checkout.sessions.retrieve(winner.providerRef)
          );
          if (sandbox && recorded.livemode !== false) {
            throw new Error('A demo shopper requires a Stripe test session.');
          }
          res.status(200).json({ order, url: recorded.url ?? undefined });
          return;
        }
      }

      openTelemetryCollector.info('Shop checkout started', {
        orderRef: recordRef(order.id),
        cartRef: recordRef(cartId)
      });
      recordBusinessEvent(openTelemetryCollector, 'checkout_started', {
        channel: 'shop'
      });
      // The cart is left as it is until the order is paid (the paid-order
      // step clears it), so "Back" from Stripe's page loses nothing.
      res.status(200).json({ order, url: session.url });
    } catch (error) {
      openTelemetryCollector.error(
        'Shop checkout could not start a payment — order left pending, cart left intact',
        { orderRef: recordRef(order.id), cartRef: recordRef(cartId), ...errorFields(error) }
      );
      res
        .status(502)
        .send(
          'We could not start the payment. Nothing was charged. Try again.'
        );
    }
  }
);

export const shopOrders = handlers.get(
  schemaValidator,
  '/orders',
  {
    name: 'Shop Orders',
    access: 'protected',
    summary: "The signed-in user's own orders, newest first",
    auth,
    responses: { 200: array(OrderSchemas.OrderSchema), 401: string }
  },
  async (req, res) => {
    const userId = userIdOf(req);
    if (!userId) {
      res.status(401).send('Sign in to see your orders.');
      return;
    }
    const ids = await shopCartServiceFactory().orderIdsFor(userId);
    // One query for the page of orders, returned in the newest-first order
    // the ids were found in.
    const fetched = ids.length
      ? await orderServiceFactory().listOrders({ ids })
      : [];
    const byId = new Map(fetched.map((order) => [order.id, order]));
    res
      .status(200)
      .json(
        ids
          .map((id) => byId.get(id))
          .filter((order): order is NonNullable<typeof order> => order != null)
      );
  }
);
