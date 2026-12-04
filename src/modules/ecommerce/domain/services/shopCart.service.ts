import { storeTenantOf } from '../../persistence/storeTenant';
import {
  EntityManager,
  LockMode,
  UniqueConstraintViolationException
} from '@mikro-orm/core';

/** Rows read per query when walking every cart. */
const CART_BATCH_SIZE = 500;
import { deleteInBatches } from '@launch-clinic/core';
import { Cart } from '../../persistence/entities/cart.entity';
import { Inventory } from '../../persistence/entities/inventory.entity';
import { Order } from '../../persistence/entities/order.entity';
import { Payment } from '../../persistence/entities/payment.entity';
import { Variant } from '../../persistence/entities/variant.entity';

/**
 * The signed-in user's own cart, for the browser-facing shop routes.
 *
 * The cart routes under /cart are service-to-service: they take a cart id and
 * trust the caller. A browser must not be handed that, or one user could read
 * or change another's cart by guessing or learning its id. The shop routes
 * never accept a cart id: the cart is found by the user id in the verified
 * session token (stored in `customerId`), and opened the first time it is
 * needed. Items are then changed through the ordinary cart service.
 */
export class ShopCartService {
  constructor(private readonly em: EntityManager) {}

  /** The id of the user's open cart, or null when they have none yet. */
  async findOpenCartId(userId: string): Promise<string | null> {
    const cart = await this.em.findOne(
      Cart,
      { customerId: userId, status: 'open' },
      { fields: ['id'], orderBy: { createdAt: 'DESC' } }
    );
    return cart?.id ?? null;
  }

  /** The id of the user's open cart, opening an empty one if needed. */
  async openCartId(userId: string): Promise<string> {
    const existing = await this.findOpenCartId(userId);
    if (existing) return existing;
    const cart = this.em.create(Cart, {
      organizationId: storeTenantOf(this.em),
      customerId: userId,
      status: 'open',
      items: []
    });
    try {
      await this.em.persist(cart).flush();
      return cart.id;
    } catch (error) {
      // A concurrent request opened the cart first: the open-cart unique
      // index refused this one, so answer with the winner.
      if (!(error instanceof UniqueConstraintViolationException)) throw error;
      this.em.clear();
      const winner = await this.findOpenCartId(userId);
      if (!winner) throw error;
      return winner;
    }
  }

  /**
   * Every cart that has something in it, for the demo reset, which empties
   * them all. Carts are read in batches of CART_BATCH_SIZE on the id order,
   * so memory per query stays bounded however many carts exist.
   */
  async filledCartIds(): Promise<string[]> {
    const filled: string[] = [];
    let after: string | undefined;
    for (;;) {
      const carts = await this.em.find(
        Cart,
        after ? { id: { $gt: after } } : {},
        {
          fields: ['id', 'items'],
          orderBy: { id: 'asc' },
          limit: CART_BATCH_SIZE
        }
      );
      for (const cart of carts) {
        if (cart.items.length > 0) filled.push(cart.id);
      }
      if (carts.length < CART_BATCH_SIZE) return filled;
      after = carts[carts.length - 1].id;
    }
  }

  /**
   * The ids of this person's own orders, newest first. The shop's order list
   * starts from the user in the verified token, never from an id the browser
   * sent, the same rule the cart follows.
   */
  async orderIdsFor(userId: string, limit = 10): Promise<string[]> {
    const orders = await this.em.find(
      Order,
      { customerId: userId },
      { fields: ['id'], orderBy: { createdAt: 'DESC' }, limit }
    );
    return orders.map((order) => order.id);
  }

  /**
   * The demo reset's shop half: forgets every order and payment record and
   * puts each listed variant's stock back. Everyone shares the demo sign-ins,
   * so without this the order list and the stock would be whatever the last
   * visitors left. Nothing is refunded here: the demo only takes test-mode
   * payments. Never called outside the signed demo reset.
   */
  async restoreDemoShop(
    stockByVariantExternalId: Map<string, number>
  ): Promise<{ ordersRemoved: number }> {
    // Payments and orders go first, a bounded page per statement.
    await deleteInBatches(this.em, Payment);
    const ordersRemoved = await deleteInBatches(this.em, Order);
    // Then one transaction that locks the inventory rows before resetting
    // them: a stock adjustment the worker is applying at the same moment
    // either commits first (and is then reset) or waits for the reset and
    // applies on top of it.
    await this.em.transactional(async (em) => {
      const variants = await em.find(
        Variant,
        { externalId: { $in: [...stockByVariantExternalId.keys()] } },
        { fields: ['id', 'externalId'] }
      );
      const inventory = await em.find(
        Inventory,
        { variantId: { $in: variants.map((variant) => variant.id) } },
        { lockMode: LockMode.PESSIMISTIC_WRITE }
      );
      const externalIdByVariantId = new Map(
        variants.map((variant) => [variant.id, variant.externalId])
      );
      for (const row of inventory) {
        const externalId = externalIdByVariantId.get(row.variantId);
        const stock =
          externalId === undefined
            ? undefined
            : stockByVariantExternalId.get(externalId);
        if (stock === undefined) continue;
        em.assign(row, { stock });
      }
      await em.flush();
    });
    return { ordersRemoved };
  }
}
