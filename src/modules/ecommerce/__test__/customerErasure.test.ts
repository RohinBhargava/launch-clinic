import { randomUUID } from 'node:crypto';
import { EntityManager } from '@mikro-orm/core';
import {
  cleanupTestDatabase,
  setupTestDatabase,
  TestSetupResult
} from './test-utils';

describe('erasing a customer also removes the copies derived from their orders', () => {
  let setup: TestSetupResult;

  beforeAll(async () => {
    setup = await setupTestDatabase();
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  async function givenPayment(em: EntityManager, orderId: string) {
    const { Payment } = await import('../persistence/entities');
    em.persist(
      em.create(Payment, {
        orderId,
        amountCents: 1200,
        currency: 'usd',
        status: 'succeeded',
        providerRef: `pi_${randomUUID()}`
      } as never)
    );
    await em.flush();
  }

  async function givenOrderEvent(em: EntityManager, orderId: string) {
    const { OrderEventRecord } = await import('../persistence/entities');
    em.persist(
      em.create(OrderEventRecord, {
        orderId,
        fromStatus: 'pending',
        toStatus: 'paid',
        items: [],
        processed: false,
        retryCount: 3
      } as never)
    );
    await em.flush();
  }

  it('deletes the payments recorded against the erased orders, and only those', async () => {
    const { CustomerErasureService } = await import(
      '../domain/services/customerErasure.service'
    );
    const { Payment } = await import('../persistence/entities');
    const em = setup.orm!.em.fork() as unknown as EntityManager;
    const erasedOrder = randomUUID();
    const otherOrder = randomUUID();
    await givenPayment(em, erasedOrder);
    await givenPayment(em, erasedOrder);
    await givenPayment(em, otherOrder);
    await givenOrderEvent(em, erasedOrder);
    await givenOrderEvent(em, otherOrder);

    const result = await new CustomerErasureService(em).eraseDerivedCopies([
      erasedOrder
    ]);

    expect(result).toEqual({ paymentsDeleted: 2, orderEventsDeleted: 1 });
    const { OrderEventRecord } = await import('../persistence/entities');
    const fresh = setup.orm!.em.fork() as unknown as EntityManager;
    expect(await fresh.count(OrderEventRecord, { orderId: erasedOrder } as never)).toBe(0);
    expect(await fresh.count(OrderEventRecord, { orderId: otherOrder } as never)).toBe(1);
    expect(await fresh.count(Payment, { orderId: erasedOrder } as never)).toBe(0);
    expect(await fresh.count(Payment, { orderId: otherOrder } as never)).toBe(1);
  });

  it('does nothing for a customer with no orders', async () => {
    const { CustomerErasureService } = await import(
      '../domain/services/customerErasure.service'
    );
    const em = setup.orm!.em.fork() as unknown as EntityManager;
    expect(
      await new CustomerErasureService(em).eraseDerivedCopies([])
    ).toEqual({ paymentsDeleted: 0, orderEventsDeleted: 0 });
  });
});
