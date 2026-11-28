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

export const seedDemo = handlers.post(
  schemaValidator,
  '/demo/seed',
  {
    name: 'Seed Demo',
    access: 'internal',
    summary:
      'Loads the demo shop catalog; with restore, also empties every cart',
    auth: { hmac: { secretKeys: { default: HMAC_SECRET_KEY } } },
    body: { restore: optional(boolean) },
    responses: {
      200: {
        productsImported: number,
        variantsImported: number,
        cartsCleared: number
      }
    }
  },
  async (req, res) => {
    const imported = await importProducts(demoCatalog);
    let cartsCleared = 0;
    if (req.body.restore) {
      // Through the cart service, so its cache is emptied with the row.
      for (const id of await shopCartServiceFactory().filledCartIds()) {
        await cartServiceFactory().clearCart({ id });
        cartsCleared++;
      }
    }
    openTelemetryCollector.info('Demo shop seed complete', {
      ...imported,
      cartsCleared
    });
    res.status(200).json({ ...imported, cartsCleared });
  }
);
