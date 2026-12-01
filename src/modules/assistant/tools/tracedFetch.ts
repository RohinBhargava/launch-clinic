import { outboundRequestHeaders } from '@launch-clinic/monitoring';

/** How long one call to another service may take before it is given up. */
export const SERVICE_CALL_TIMEOUT_MS = 20_000;

/**
 * The fetch the assistant calls other services with: every request carries
 * the request id and W3C trace context of the request it serves, and gives
 * up after SERVICE_CALL_TIMEOUT_MS unless the caller set its own signal.
 */
export function tracedFetch(base: typeof fetch = globalThis.fetch): typeof fetch {
  return (input, init = {}) => {
    const headers = new Headers(init.headers);
    for (const [name, value] of Object.entries(outboundRequestHeaders())) {
      if (!headers.has(name)) headers.set(name, value);
    }
    return base(input, {
      ...init,
      headers,
      signal: init.signal ?? AbortSignal.timeout(SERVICE_CALL_TIMEOUT_MS)
    });
  };
}
