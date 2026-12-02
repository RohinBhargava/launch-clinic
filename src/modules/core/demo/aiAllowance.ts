import type { TtlCache } from '@forklaunch/core/cache';
import { RateLimiter } from '@forklaunch/core/http';
import { isSandboxEmail, SANDBOX_LIFETIME_MINUTES } from './sandbox.constants';

/**
 * How much AI one demo sandbox may use, whoever of its three people asks.
 * Past it the request is refused before any model is called. The shared
 * password demo and real clinics have no such cap.
 */
export const SANDBOX_AI_ALLOWANCE = {
  /** Assistant turns: a new task, or a decision on a paused tool call. */
  assistant: 30,
  /** Visit summaries, from the visit page or through the assistant. */
  summary: 20
} as const;

export type SandboxAiUse = keyof typeof SANDBOX_AI_ALLOWANCE;

export const SANDBOX_AI_ALLOWANCE_USED =
  'This sandbox has used its AI allowance. Start a new one from the home page to keep going.';

/**
 * The sandbox a session belongs to, from the sign-in address IAM puts in
 * every session token: `<person>.<sandbox short id>@sandbox.launch-clinic.example`.
 * The three people of one sandbox share the short id.
 */
export function sandboxOfSession(session: unknown): string | undefined {
  const email = (session as { email?: unknown } | undefined)?.email;
  if (typeof email !== 'string' || !isSandboxEmail(email)) return undefined;
  const local = email.slice(0, email.indexOf('@'));
  return local.slice(local.lastIndexOf('.') + 1) || undefined;
}

/**
 * Counts one use of the sandbox's AI allowance and says whether it was still
 * there. Anyone not in a sandbox is always allowed. The count lives in the
 * service's cache for longer than a sandbox lives, so it never resets while
 * the sandbox exists. If the cache cannot be reached the use is allowed (the
 * creation limits and the live cap still bound the total).
 */
export async function takeSandboxAiAllowance(
  cache: TtlCache,
  session: unknown,
  use: SandboxAiUse
): Promise<{ allowed: boolean; sandbox?: string; remaining?: number }> {
  const sandbox = sandboxOfSession(session);
  if (!sandbox) return { allowed: true };
  const result = await new RateLimiter(cache).check(
    `demo-sandbox-ai:${sandbox}:${use}`,
    SANDBOX_AI_ALLOWANCE[use],
    (SANDBOX_LIFETIME_MINUTES + 60) * 60_000
  );
  return { allowed: result.allowed, sandbox, remaining: result.remaining };
}
