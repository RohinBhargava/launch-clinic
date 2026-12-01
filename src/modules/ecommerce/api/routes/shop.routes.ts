/**
 * The browser-facing shop routes: see shop.controller.ts. Everything else in
 * this service is service-to-service.
 */

import { forklaunchRouter, schemaValidator } from '../../schema';
import { ci, tokens } from '../../bootstrapper';
import {
  shopAddCartItem,
  shopCatalog,
  shopCheckout,
  shopOrders,
  shopPaymentsOnboardingLink,
  shopPaymentsStatus,
  shopClearCart,
  shopGetCart,
  shopRemoveCartItem
} from '../controllers/shop.controller';

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);

export const shopRouter = forklaunchRouter(
  '/shop',
  schemaValidator,
  openTelemetryCollector
);

export const shopCatalogRoute = shopRouter.get('/catalog', shopCatalog);
export const shopGetCartRoute = shopRouter.get('/cart', shopGetCart);
export const shopAddCartItemRoute = shopRouter.post(
  '/cart/items',
  shopAddCartItem
);
export const shopRemoveCartItemRoute = shopRouter.delete(
  '/cart/items/:variantId',
  shopRemoveCartItem
);
export const shopClearCartRoute = shopRouter.delete('/cart', shopClearCart);
export const shopPaymentsStatusRoute = shopRouter.get(
  '/payments/status',
  shopPaymentsStatus
);
export const shopPaymentsOnboardingLinkRoute = shopRouter.post(
  '/payments/onboarding-link',
  shopPaymentsOnboardingLink
);
export const shopCheckoutRoute = shopRouter.post('/checkout', shopCheckout);
export const shopOrdersRoute = shopRouter.get('/orders', shopOrders);
