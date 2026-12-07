import { isSandboxEmail } from '@launch-clinic/core';

export const SANDBOX_CHECKOUT_OFF = 'Only the clinic operator can configure the demo payment account.';

export function isSandboxShopper(req: { session?: object }): boolean {
  const email = (req.session as { email?: unknown } | undefined)?.email;
  return isSandboxEmail(typeof email === 'string' ? email : undefined);
}
