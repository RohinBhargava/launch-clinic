import { purgeRows, type PurgeCounts } from '@launch-clinic/core';
import type { EntityManager } from '@mikro-orm/core';
import { Cart } from '../../persistence/entities/cart.entity';
import { Order } from '../../persistence/entities/order.entity';

/**
 * A demo sandbox's shop rows. The shop keys carts and orders by the shopper
 * (the signed-in user id in `customerId`), and payment records and order
 * events by the order. Orders go last: the others point at them.
 *
 * Sandboxes cannot check out (see demoSandboxCheckout.util.ts), so in
 * practice this is their carts; orders are covered for when they can.
 */
export async function purgeSandboxShoppers(
  em: EntityManager,
  userIds: string[]
): Promise<PurgeCounts> {
  if (!userIds.length) return {};
  // The shopper id is sealed: rows are found by its blind index (an ORM
  // query), then deleted by their own ids.
  const [orders, carts] = await Promise.all([
    em.find(Order, { customerId: { $in: userIds } }, { fields: ['id'] }),
    em.find(Cart, { customerId: { $in: userIds } }, { fields: ['id'] })
  ]);
  const orderIds = orders.map((order) => order.id);
  return purgeRows({ shared: em }, [
    { property: 'orderId', values: orderIds },
    {
      property: 'id',
      values: [...carts.map((cart) => cart.id), ...orderIds],
      only: ['Cart', 'Order']
    }
  ]);
}
