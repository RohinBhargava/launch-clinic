/**
 * A page of a list: the limit asked for, never more than `maxLimit` (and
 * `maxLimit` when none is asked for), from `offset`.
 */
export function pageOf(
  query: { limit?: string; offset?: string },
  maxLimit: number
): { limit: number; offset: number } {
  const limit = Number(query.limit ?? maxLimit);
  const offset = Number(query.offset ?? 0);
  return {
    limit: Math.min(
      Math.max(Number.isFinite(limit) ? Math.trunc(limit) : maxLimit, 1),
      maxLimit
    ),
    offset: Math.max(Number.isFinite(offset) ? Math.trunc(offset) : 0, 0)
  };
}
