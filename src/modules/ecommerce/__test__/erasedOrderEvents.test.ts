import { describe, expect, it } from 'vitest';
import { splitErasedOrderEvents } from '../domain/utils/erasedOrderEvents.util';

describe('queued order events of an erased order', () => {
  it('are set apart from the events of orders that still exist', () => {
    const events = [
      { id: 'e1', orderId: 'kept' },
      { id: 'e2', orderId: 'erased' },
      { id: 'e3', orderId: 'kept' }
    ];
    const { live, erased } = splitErasedOrderEvents(events, new Set(['kept']));
    expect(live.map((event) => event.id)).toEqual(['e1', 'e3']);
    expect(erased.map((event) => event.id)).toEqual(['e2']);
  });
});
