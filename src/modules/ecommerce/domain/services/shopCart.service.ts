import { EntityManager } from '@mikro-orm/core';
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
      customerId: userId,
      status: 'open',
      items: []
    });
    await this.em.persist(cart).flush();
    return cart.id;
  }

  /** Every cart that has something in it. For the demo reset, which empties them all. */
  async filledCartIds(): Promise<string[]> {
    const carts = await this.em.find(Cart, {}, { fields: ['id', 'items'] });
    return carts.filter((cart) => cart.items.length > 0).map((cart) => cart.id);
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
    await this.em.nativeDelete(Payment, {});
    const ordersRemoved = await this.em.nativeDelete(Order, {});
    const variants = await this.em.find(
      Variant,
      { externalId: { $in: [...stockByVariantExternalId.keys()] } },
      { fields: ['id', 'externalId'] }
    );
    for (const variant of variants) {
      const stock = stockByVariantExternalId.get(variant.externalId);
      if (stock === undefined) continue;
      await this.em.nativeUpdate(
        Inventory,
        { variantId: variant.id },
        { stock }
      );
    }
    return { ordersRemoved };
  }
}
