/**
 * Order events still queued (in Redis) when a customer is erased name an
 * order that no longer exists. The worker drops them instead of acting on
 * them, retrying them or keeping them as failed events, so customer erasure
 * leaves no copy of the order behind in the queue or in order_event_record.
 * (The queue holds the order id, the transition and the lines, never the
 * customer.)
 */
export function splitErasedOrderEvents<T extends { orderId: string }>(
  events: T[],
  existingOrderIds: ReadonlySet<string>
): { live: T[]; erased: T[] } {
  const live: T[] = [];
  const erased: T[] = [];
  for (const event of events) {
    (existingOrderIds.has(event.orderId) ? live : erased).push(event);
  }
  return { live, erased };
}
