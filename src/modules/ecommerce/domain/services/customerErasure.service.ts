import { EntityManager } from '@mikro-orm/core';
import { Order } from '../../persistence/entities/order.entity';
import { Payment } from '../../persistence/entities/payment.entity';

/**
 * What a customer's erasure removes besides the rows that name them: the
 * payments recorded against their orders (amounts, provider references and
 * the idempotency keys built from the order id). Erasing the orders alone
 * would leave those copies behind, still linkable to the person through the
 * payment provider.
 */
export class CustomerErasureService {
  constructor(private readonly em: EntityManager) {}

  /** The ids of the customer's orders, read before the orders are erased. */
  async orderIdsOf(customerId: string): Promise<string[]> {
    const orders = await this.em.find(
      Order,
      { customerId },
      { fields: ['id'] }
    );
    return orders.map((order) => order.id);
  }

  /** Deletes the payments recorded against those orders. */
  async eraseDerivedCopies(orderIds: string[]): Promise<{ paymentsDeleted: number }> {
    if (orderIds.length === 0) return { paymentsDeleted: 0 };
    let paymentsDeleted = 0;
    for (let start = 0; start < orderIds.length; start += 500) {
      paymentsDeleted += await this.em.nativeDelete(Payment, {
        orderId: { $in: orderIds.slice(start, start + 500) }
      });
    }
    return { paymentsDeleted };
  }
}
