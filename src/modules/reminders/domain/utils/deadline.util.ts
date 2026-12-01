/** How long a call to another service may take before it is given up. */
export const SERVICE_CALL_TIMEOUT_MS = 10_000;

/**
 * Rejects with a `TimeoutError` when `work` has not settled within `ms`, so a
 * slow dependency cannot hold a request or a job open indefinitely.
 */
export function withDeadline<T>(
  work: Promise<T>,
  ms: number,
  label: string
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error(`${label} did not answer within ${ms} ms`);
      error.name = 'TimeoutError';
      reject(error);
    }, ms);
  });
  return Promise.race([work, deadline]).finally(() => clearTimeout(timer));
}
