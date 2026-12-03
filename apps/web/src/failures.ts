/**
 * Records a failure the screen recovers from (a retry, a fallback value) in
 * the browser console, so a handled error is never silent: the operation,
 * the screen it happened on, the error's type and its stack.
 */
export function noteFailure(what: string, error: unknown): void {
  const err = error instanceof Error ? error : new Error(String(error));
  console.warn(`[${what}]`, {
    operation: what,
    screen: typeof window === 'undefined' ? undefined : window.location.hash.split('?')[0] || '/',
    errorType: err.name,
    stack: err.stack
  });
}
