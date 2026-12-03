import { generateHmacAuthHeaders } from '@forklaunch/core/http';

/**
 * A POST to another service of this app, signed with the key services use
 * between themselves (HMAC_SECRET_KEY). The answer is parsed JSON; anything
 * but a 2xx is an error that names the service and the status.
 */
export async function postToPeer<T = Record<string, unknown>>(options: {
  service: string;
  baseUrl: string;
  path: string;
  body: Record<string, unknown>;
  hmacSecretKey: string;
  /** A sleeping service has to wake and open its database first. */
  timeoutMs?: number;
}): Promise<T> {
  const response = await fetch(
    `${options.baseUrl.replace(/\/+$/, '')}${options.path}`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...generateHmacAuthHeaders({
          secretKey: options.hmacSecretKey,
          method: 'POST',
          path: options.path,
          body: options.body
        })
      },
      body: JSON.stringify(options.body),
      signal: AbortSignal.timeout(options.timeoutMs ?? 25_000)
    }
  );
  const text = await response.text();
  if (!response.ok)
    throw new Error(
      `${options.service} answered ${response.status}: ${text.slice(0, 200)}`
    );
  return (text ? JSON.parse(text) : {}) as T;
}
