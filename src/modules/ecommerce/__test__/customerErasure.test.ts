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

    const result = await new CustomerErasureService(em).eraseDerivedCopies([
      erasedOrder
    ]);

    expect(result.paymentsDeleted).toBe(2);
    const fresh = setup.orm!.em.fork() as unknown as EntityManager;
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
    ).toEqual({ paymentsDeleted: 0 });
  });
});
