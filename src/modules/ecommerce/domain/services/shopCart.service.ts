import { EntityManager } from '@mikro-orm/core';
import { Cart } from '../../persistence/entities/cart.entity';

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
}
