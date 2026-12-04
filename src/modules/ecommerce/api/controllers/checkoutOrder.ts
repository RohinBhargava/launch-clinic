/**
 * The order half of checkout, shared by the two ways in:
 *
 *   - POST /checkout       service-to-service (HMAC), any cart id, pays with a
 *                          PaymentIntent (checkout.controller.ts)
 *   - POST /shop/checkout  a signed-in person's own cart, pays on Stripe's
 *                          hosted Checkout page (shop.controller.ts)
 *
 * Everything that decides WHAT is being bought and for HOW MUCH lives here so
 * the two cannot drift: the pending-order reuse, the stale-order replacement,
 * the stock check, pricing from the variants' current prices, tax, shipping
 * and the order insert with its race recovery. How the order is then paid for
 * is the caller's business.
 */
import { withAuditActor } from '../../domain/utils/personalDataAudit.util';

import { OrderStatus } from '@forklaunch/interfaces-ecommerce/types';
import {
  NotFoundError,
  UniqueConstraintViolationException
} from '@mikro-orm/core';
import { ci, tokens } from '../../bootstrapper';
import { recordRef } from '@launch-clinic/monitoring';

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);
const cartServiceFactory = ci.scopedResolver(tokens.CartService);
const variantServiceFactory = ci.scopedResolver(tokens.VariantService);
const catalogLookupServiceFactory = ci.scopedResolver(
  tokens.CatalogLookupService
);
const orderServiceFactory = ci.scopedResolver(tokens.OrderService);
const orderCartLookupServiceFactory = ci.scopedResolver(
  tokens.OrderCartLookupService
);
const taxServiceFactory = ci.scopedResolver(tokens.TaxService);
const shippingServiceFactory = ci.scopedResolver(tokens.ShippingService);

type CheckoutShippingAddress = {
  name: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
};

type CheckoutOrder = Awaited<
  ReturnType<ReturnType<typeof orderServiceFactory>['getOrder']>
>;

export type CheckoutOrderResult =
  | {
      ok: true;
      cartId: string;
      order: CheckoutOrder;
      /** A stale PENDING order this call cancelled to make room for `order`. */
      replacedOrderId?: string;
    }
  | { ok: false; status: 400; message: string };

/** The same variants in the same quantities, in any order. */
function sameBasket(
  a: { variantId: string; quantity: number }[],
  b: { variantId: string; quantity: number }[]
): boolean {
  const count = (items: { variantId: string; quantity: number }[]) => {
    const map = new Map<string, number>();
    for (const item of items) {
      map.set(item.variantId, (map.get(item.variantId) ?? 0) + item.quantity);
    }
    return map;
  };
  const left = count(a);
  const right = count(b);
  if (left.size !== right.size) return false;
  for (const [variantId, quantity] of left) {
    if (right.get(variantId) !== quantity) return false;
  }
  return true;
}

/**
 * Finds or creates the one PENDING order for this cart.
 *
 * `pickup: true` is for goods handed over at the counter: nothing is shipped,
 * so shipping is 0 and the shipping service is not asked. Tax is still worked
 * out for `shippingAddress`, which is then the place of sale.
 */
export async function resolveCheckoutOrder(params: {
  cartId: string;
  shippingAddress: CheckoutShippingAddress;
  pickup?: boolean;
  keepCartUntilPaid?: boolean;
}): Promise<CheckoutOrderResult> {
  const req = { body: params };
  const cart = await cartServiceFactory().getCart({ id: params.cartId });

  // Checkout idempotency (retry safety). If this cart already
  // has a still-PENDING order — e.g. an earlier checkout call for it got
  // as far as creating the order but never got as far as (or failed at)
  // creating the payment, see the payment try/catch below — reuse that
  // order rather than creating a second one.
  //
  // Reusing the order is only half of it: the payment-reuse block further
  // down is what stops the retry opening a second live provider payment
  // against that reused order. Neither half is sufficient alone.
  //
  // Scoped to PENDING specifically, not just cartId: a cart can
  // legitimately be reused for a second, later checkout once the order it
  // produced has moved past PENDING (see order.entity.ts's cartId
  // comment) — matching on cartId alone would wrongly "reuse" (and thus
  // block a fresh checkout for) a cart whose prior order already
  // succeeded or was cancelled. OrderCartLookupService's query already
  // encodes this by filtering on status = PENDING, not just cartId.
  const existingPendingOrderId =
    await orderCartLookupServiceFactory().findPendingOrderIdByCartId(cart.id);

  // The empty-cart rejection is deliberately *after* that lookup, not
  // before it. A successful checkout clears the cart (see the clearCart
  // call below), so on any retry this cart is empty — and rejecting empty
  // carts first made the reuse path above unreachable in precisely the
  // situation it exists for. The client got a 400 and, having no order to
  // resume, went on to build a fresh cart and open a second order for the
  // same purchase. Observed live: swapping payment provider at checkout
  // produced two orders for one basket, the abandoned one still holding an
  // open provider payment.
  //
  // An empty cart with no pending order is still a genuine error: there is
  // nothing to buy and nothing to resume.
  if (!cart.items.length && !existingPendingOrderId) {
    return {
      ok: false,
      status: 400,
      message: 'Cannot checkout an empty cart'
    };
  }

  let order;
  // A pending order for this cart means one of two very different things,
  // and telling them apart is what stops a shopper being charged for the
  // wrong basket.
  //
  // If the cart is empty, checkout already consumed it: the order IS the
  // basket, and resuming is exactly right.
  //
  // If the cart has items again, the shopper went back and changed their
  // mind — added something, removed something — and the order is now a
  // snapshot of a basket that no longer exists. Reusing it silently bills
  // them for the old contents and drops whatever they added, with nothing
  // on screen to say so. Observed directly: add a second product, return to
  // checkout, and the total is unchanged at the first product's price.
  //
  // The stale order is cancelled and a fresh one priced from the current
  // cart. Cancelling rather than repricing keeps one order meaning one
  // basket at one price, and leaves an auditable trail of what was
  // abandoned instead of mutating an order's contents underneath a payment
  // that was already quoted against them.
  //
  // `keepCartUntilPaid` is for a caller that leaves the cart filled until the
  // order is paid (the shop's hosted-page checkout, where the shopper can
  // come back from Stripe's page and carry on). There a filled cart no
  // longer means "changed": it is compared with the order line by line, and
  // only a different basket replaces the order. Without that, every second
  // click on Pay would cancel the order and open another one.
  const existingPendingOrder = existingPendingOrderId
    ? await orderServiceFactory().getOrder({ id: existingPendingOrderId })
    : undefined;
  const cartChangedSinceOrder =
    existingPendingOrder != null &&
    cart.items.length > 0 &&
    !(
      params.keepCartUntilPaid &&
      sameBasket(existingPendingOrder.items, cart.items)
    );
  let replacedOrderId: string | undefined;

  if (existingPendingOrderId && existingPendingOrder && !cartChangedSinceOrder) {
    order = existingPendingOrder;
    openTelemetryCollector.info(
      'Reusing existing pending order for checkout retry',
      { cartRef: recordRef(cart.id), orderRef: recordRef(order.id) }
    );
  } else {
    if (cartChangedSinceOrder && existingPendingOrderId) {
      // Cancelling frees the cart's partial unique index so the new order
      // can take its place — that index permits only one PENDING order per
      // cart, which is what makes this an explicit replacement rather than
      // a second live order for the same basket.
      try {
        await orderServiceFactory().transitionOrder({
          id: existingPendingOrderId,
          to: OrderStatus.CANCELLED
        });
      } catch (error) {
        // Two requests replacing the same stale order at once: the other one
        // cancelled it first, which is all this needed. Anything else (the
        // order was PAID in the meantime, say) is a real refusal.
        const now = await orderServiceFactory().getOrder({
          id: existingPendingOrderId
        });
        if (!params.keepCartUntilPaid || now.status !== OrderStatus.CANCELLED) {
          throw error;
        }
      }
      replacedOrderId = existingPendingOrderId;
      openTelemetryCollector.info(
        'Cart changed after checkout — cancelled the stale order and repriced',
        { cartRef: recordRef(cart.id), cancelledOrderRef: recordRef(existingPendingOrderId) }
      );
    }
    // Stock check up front, before anything is priced or persisted — a
    // customer should never be told an order succeeded and then find out
    // separately that an item was unavailable.
    const variantIds = [...new Set(cart.items.map((item) => item.variantId))];
    const stock =
      await catalogLookupServiceFactory().findStockByVariantIds(variantIds);
    const stockChecks = cart.items.map((item) => ({
      variantId: item.variantId,
      available: (stock[item.variantId] ?? 0) >= item.quantity
    }));
    const outOfStock = stockChecks.filter((check) => !check.available);
    if (outOfStock.length) {
      return {
        ok: false,
        status: 400,
        message: `Insufficient stock for variant(s): ${outOfStock
            .map((c) => c.variantId)
            .join(', ')}`
      };
    }

    // Price each line from the variant's current price — the cart itself
    // only carries variantId + quantity, never a price (prices can move
    // between add-to-cart and checkout; checkout always uses the price at
    // the moment of purchase).
    const variantsById = new Map(
      (await variantServiceFactory().listVariants({ ids: variantIds })).map(
        (variant) => [variant.id, variant]
      )
    );
    const variants = cart.items.map((item) => {
      const variant = variantsById.get(item.variantId);
      if (!variant) {
        throw new NotFoundError(`Variant ${item.variantId} not found`);
      }
      return variant;
    });
    const orderItems = cart.items.map((item, i) => ({
      variantId: item.variantId,
      quantity: item.quantity,
      unitPriceCents: variants[i].priceCents
    }));

    const subtotalCents = orderItems.reduce(
      (sum, item) => sum + item.quantity * item.unitPriceCents,
      0
    );

    // No promo code in this slice — discount is always 0 until the
    // promotions PR lands (see the module-level comment above).
    const discountCents = 0;
    const discountedSubtotalCents = Math.max(
      0,
      subtotalCents - discountCents
    );

    const [taxResult, shippingResult] = await Promise.all([
      taxServiceFactory().calculate({
        // Taxed on the discounted amount, as one line — not prorated
        // across the original per-item lines, a reasonable v1
        // simplification.
        lineItemCents: [discountedSubtotalCents],
        shippingAddress: req.body.shippingAddress
      }),
      params.pickup
        ? Promise.resolve({ shippingCents: 0 })
        : shippingServiceFactory().calculate({
        shippingAddress: req.body.shippingAddress,
        subtotalCents: discountedSubtotalCents
      })
    ]);
    if (taxResult.estimated) {
      openTelemetryCollector.warn(
        'Order tax is a flat estimate — Stripe Tax was unreachable',
        { cartRef: recordRef(cart.id) }
      );
    }

    // No gift card in this slice — applied amount is always 0 until the
    // promotions PR lands (see the module-level comment above).
    const giftCardCents = 0;
    const totalCents = Math.max(
      0,
      discountedSubtotalCents +
        taxResult.taxCents +
        shippingResult.shippingCents -
        giftCardCents
    );

    // 3rd arg is the cartId association (see order.mappers.ts's
    // CreateOrderMapper.toEntity) — what makes the reuse lookup above
    // possible on a future retry for this same cart.
    //
    // The existingPendingOrderId lookup above is a plain findOne, not a
    // lock — two concurrent checkout calls for the same cart (a
    // double-clicked "Pay", or a client retry racing the original) can
    // both read no-pending-order and both reach this createOrder call.
    // order.entity.ts's partial unique index on (cartId where status =
    // PENDING) is what actually closes that race: only one of the two
    // inserts can succeed, and the loser gets a
    // UniqueConstraintViolationException here rather than silently
    // creating a second order (and, worse, a second live payment) for
    // the same cart.
    try {
      order = await withAuditActor(cart.customerId ?? undefined, () =>
        orderServiceFactory().createOrder(
        {
          customerId: cart.customerId,
          items: orderItems,
          shippingAddress: req.body.shippingAddress,
          subtotalCents,
          discountCents,
          taxCents: taxResult.taxCents,
          taxBreakdown: taxResult.breakdown,
          shippingCents: shippingResult.shippingCents,
          giftCardCents,
          totalCents
        },
        undefined,
        cart.id
      )
      );
    } catch (error) {
      if (!(error instanceof UniqueConstraintViolationException)) {
        throw error;
      }
      // Lost the race — the same insert-first-then-look-up-the-winner
      // pattern WebhookEventService.beginProcessing uses for its own
      // unique-constraint race. The winning request's order is now
      // committed (that's what caused our own insert to fail), so this
      // lookup will find it.
      const raceWinnerOrderId =
        await orderCartLookupServiceFactory().findPendingOrderIdByCartId(
          cart.id
        );
      if (!raceWinnerOrderId) {
        throw error;
      }
      order = await orderServiceFactory().getOrder({
        id: raceWinnerOrderId
      });
      openTelemetryCollector.info(
        'Lost race to a concurrent checkout for this cart — reusing the pending order it created',
        { cartRef: recordRef(cart.id), orderRef: recordRef(order.id) }
      );
    }
  }

  return { ok: true, cartId: cart.id, order, replacedOrderId };
}
