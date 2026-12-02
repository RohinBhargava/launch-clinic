import { isSandboxEmail } from '@launch-clinic/core';

/**
 * Paying is switched off in public demo sandboxes.
 *
 * A sandbox visitor can browse the catalog and fill their own cart, but
 * cannot open a Stripe page or start payment setup: the stock and the
 * payment account are shared by the whole deployment, and the point of a
 * sandbox is that nothing a visitor does reaches anyone else (or anything
 * outside the demo). Sandbox sign-ins are recognised by their reserved
 * address (SANDBOX_EMAIL_DOMAIN), which IAM puts in every session token.
 */
export const SANDBOX_CHECKOUT_OFF =
  'Paying is switched off in the demo sandbox: no card, no Stripe page, nothing charged. The cart works as it does for a real clinic.';

export function isSandboxShopper(req: { session?: object }): boolean {
  const email = (req.session as { email?: unknown } | undefined)?.email;
  return isSandboxEmail(typeof email === 'string' ? email : undefined);
}
