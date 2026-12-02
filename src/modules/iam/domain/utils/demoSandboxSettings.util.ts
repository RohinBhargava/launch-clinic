import { getEnvVar } from '@forklaunch/common';

// DEMO_SANDBOXES=true lets anyone start a private demo sandbox with one press
// (the public demo). Anything else, or unset, keeps them off: the routes
// answer 404 and the website shows only the password sign-in.
export const demoSandboxesEnabled = (): boolean =>
  (getEnvVar('DEMO_SANDBOXES') ?? '').trim().toLowerCase() === 'true';

// The visits service writes each sandbox's sample patients and visits.
export const visitsUrl = (): string | undefined =>
  getEnvVar('VISITS_URL') || undefined;

/**
 * The visitor's network address, for the per-visitor creation limit.
 *
 * Behind the platform's router and load balancer the address is in
 * X-Forwarded-For; the first entry is the one the visitor's own connection
 * came from. A visitor can put anything in front of it, which is why the
 * hourly ceiling for everyone together (SANDBOX_CREATES_PER_HOUR) and the cap
 * on live sandboxes stand behind this limit.
 */
export function clientAddressOf(req: {
  headers: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}): string {
  const forwarded = req.headers['x-forwarded-for'];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded)
    ?.split(',')[0]
    ?.trim();
  return first || req.socket?.remoteAddress || 'unknown';
}

/**
 * A browser call from another website is refused. Starting a sandbox signs
 * the browser in, so a page elsewhere must not be able to do it to a visitor
 * without them knowing. No Origin header (a script, curl) is allowed: that
 * signs nobody's browser in.
 */
export function originAllowed(
  req: { headers: Record<string, string | string[] | undefined> },
  allowedOrigins: string[]
): boolean {
  const origin = req.headers.origin;
  if (typeof origin !== 'string' || !origin) return true;
  if (allowedOrigins.includes(origin)) return true;
  const host = req.headers['x-forwarded-host'] ?? req.headers.host;
  try {
    return new URL(origin).host === (Array.isArray(host) ? host[0] : host);
  } catch {
    return false;
  }
}
