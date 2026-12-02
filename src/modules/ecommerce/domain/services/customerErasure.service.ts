import { EntityManager } from '@mikro-orm/core';
import { Order } from '../../persistence/entities/order.entity';
import { OrderEventRecord } from '../../persistence/entities/orderEvent.entity';
import { Payment } from '../../persistence/entities/payment.entity';

/**
 * What a customer's erasure removes besides the rows that name them: the
 * payments recorded against their orders (amounts, provider references and
 * the idempotency keys built from the order id), and the order events kept
 * in order_event_record (each holds the order's lines; failed events stay
 * there for inspection). Erasing the orders alone would leave those copies
 * behind, still linkable to the person through the payment provider.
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

  /** Deletes the payments and order events recorded against those orders. */
  async eraseDerivedCopies(
    orderIds: string[]
  ): Promise<{ paymentsDeleted: number; orderEventsDeleted: number }> {
    if (orderIds.length === 0) return { paymentsDeleted: 0, orderEventsDeleted: 0 };
    let paymentsDeleted = 0;
    let orderEventsDeleted = 0;
    for (let start = 0; start < orderIds.length; start += 500) {
      const chunk = orderIds.slice(start, start + 500);
      paymentsDeleted += await this.em.nativeDelete(Payment, {
        orderId: { $in: chunk }
      });
      orderEventsDeleted += await this.em.nativeDelete(OrderEventRecord, {
        orderId: { $in: chunk }
      });
    }
    return { paymentsDeleted, orderEventsDeleted };
  }
}
