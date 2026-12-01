/**
 * Records a failure the screen recovers from (a retry, a fallback value) in
 * the browser console, so a handled error is never silent.
 */
export function noteFailure(what: string, error: unknown): void {
  console.warn(`[${what}]`, error instanceof Error ? error.message : error);
}
