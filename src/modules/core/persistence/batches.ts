/** Rows touched per statement by bulk maintenance work. */
export const BULK_BATCH_SIZE = 500;

type BatchEntityManager = {
  find: (
    entity: never,
    where: never,
    options: never
  ) => Promise<Array<{ id: string }>>;
  nativeDelete: (entity: never, where: never) => Promise<number>;
};

/**
 * Deletes the rows matching `where` a bounded page at a time (each page one
 * statement, committed on its own), so a large table is never deleted in a
 * single statement that holds locks on every row. Returns how many went.
 */
export async function deleteInBatches(
  em: BatchEntityManager,
  entity: unknown,
  where: Record<string, unknown> = {},
  batchSize = BULK_BATCH_SIZE
): Promise<number> {
  let removed = 0;
  for (;;) {
    const page = await em.find(
      entity as never,
      where as never,
      { fields: ['id'], limit: batchSize, orderBy: { id: 'ASC' } } as never
    );
    if (page.length === 0) return removed;
    removed += await em.nativeDelete(
      entity as never,
      { id: { $in: page.map((row) => row.id) } } as never
    );
    if (page.length < batchSize) return removed;
  }
}
