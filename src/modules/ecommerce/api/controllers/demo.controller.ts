/**
 * The demo seed for the shop, called by the visits service's demo seed and
 * reset with the key services use between themselves. It loads the sample
 * catalog (safe to repeat: products are matched by their external id) and,
 * on a reset, empties every cart.
 */

import {
  boolean,
  handlers,
  number,
  optional,
  schemaValidator
} from '../../schema';
import { demoCatalog } from '../../domain/demo/demoCatalog';
import { ci, tokens } from '../../bootstrapper';
import { importProducts } from './catalogImport.controller';

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);
const cartServiceFactory = ci.scopedResolver(tokens.CartService);
const shopCartServiceFactory = ci.scopedResolver(tokens.ShopCartService);
const HMAC_SECRET_KEY = ci.resolve(tokens.HMAC_SECRET_KEY);
const HMAC_NONCE_STORE = ci.resolve(tokens.HmacNonceStore);

export const seedDemo = handlers.post(
  schemaValidator,
  '/demo/seed',
  {
    name: 'Seed Demo',
    access: 'internal',
    summary:
      'Loads the demo shop catalog; with restore, also empties every cart, forgets every order and puts stock back',
    auth: {
      hmac: {
        secretKeys: { default: HMAC_SECRET_KEY },
        nonceStore: HMAC_NONCE_STORE
      }
    },
    body: { restore: optional(boolean) },
    responses: {
      200: {
        productsImported: number,
        variantsImported: number,
        cartsCleared: number,
        ordersRemoved: optional(number)
      }
    }
  },
  async (req, res) => {
    const imported = await importProducts(demoCatalog);
    let cartsCleared = 0;
    let ordersRemoved: number | undefined;
    if (req.body.restore) {
      // Through the cart service, so its cache is emptied with the row.
      for (const id of await shopCartServiceFactory().filledCartIds()) {
        await cartServiceFactory().clearCart({ id });
        cartsCleared++;
      }
      // Orders, payment records and stock, so the shop starts each day the
      // same: see ShopCartService.restoreDemoShop.
      const stock = new Map(
        demoCatalog.flatMap((product) =>
          product.variants.map(
            (variant) => [variant.externalId, variant.initialStock] as const
          )
        )
      );
      ({ ordersRemoved } =
        await shopCartServiceFactory().restoreDemoShop(stock));
    }
    openTelemetryCollector.info('Demo shop seed complete', {
      ...imported,
      cartsCleared,
      ordersRemoved
    });
    res.status(200).json({ ...imported, cartsCleared, ordersRemoved });
  }
);
