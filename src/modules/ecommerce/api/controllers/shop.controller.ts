/**
 * The shop as a signed-in person's browser uses it.
 *
 * Every other route of this service is service-to-service (HMAC): it trusts
 * its caller with any cart or order id. These few routes are the part a web
 * page may call directly, with the session token IAM issued
 * (`Authorization: Bearer <token>`): read the catalog, and keep the caller's
 * own cart. They never take a cart id: the cart belongs to the user in the
 * verified token (see ShopCartService). Checkout stays service-to-service.
 */

import {
  handlers,
  number,
  optional,
  PLATFORM_VIEWER_ROLES,
  schemaValidator,
  string
} from '../../schema';
import { CartValidationError } from '@forklaunch/implementation-ecommerce-base/services';
import { CatalogPageSchema } from '../../domain/schemas/catalog.schema';
import { CartMapper } from '../../domain/mappers/cart.mappers';
import { ci, tokens } from '../../bootstrapper';
import { loadCatalogPage } from './product.controller';

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);
const cartServiceFactory = ci.scopedResolver(tokens.CartService);
const shopCartServiceFactory = ci.scopedResolver(tokens.ShopCartService);
const JWKS_PUBLIC_KEY_URL = ci.resolve(tokens.JWKS_PUBLIC_KEY_URL);

// Anyone signed in may shop.
const auth = {
  jwt: { jwksPublicKeyUrl: JWKS_PUBLIC_KEY_URL },
  allowedRoles: PLATFORM_VIEWER_ROLES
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
      title: optional(string),
      limit: optional(number),
      offset: optional(number)
    },
    responses: { 200: CatalogPageSchema, 401: string }
  },
  async (req, res) => {
    res.status(200).json(await loadCatalogPage(req.query));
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
    body: { variantId: string, quantity: number },
    responses: { 200: CartMapper.schema, 400: string, 401: string }
  },
  async (req, res) => {
    const userId = userIdOf(req);
    if (!userId) {
      res.status(401).send('Sign in to use the cart.');
      return;
    }
    const cartId = await shopCartServiceFactory().openCartId(userId);
    try {
      res
        .status(200)
        .json(await cartServiceFactory().addItem({ cartId, ...req.body }));
    } catch (error) {
      if (error instanceof CartValidationError) {
        openTelemetryCollector.warn('Invalid cart item quantity', error);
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
    params: { variantId: string },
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
