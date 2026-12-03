// Public demo sandboxes: one visitor's private copy of the two demo clinics.
//
// IAM creates a sandbox when someone presses "Try the demo" (two clinics, the
// three demo sign-ins, the sample patients and visits) and signs them in. The
// visits service's scheduled sweep deletes it, in every service, once it has
// ended. The numbers below are the whole policy; the README and the pull
// request that added this explain them.

/** A sandbox lives this long from the moment it is created, active or not. */
export const SANDBOX_LIFETIME_MINUTES = 120;

/**
 * How often the platform calls the sweep
 * (`forklaunch app schedule ... --schedule "rate(10 minutes)"`). Longer than
 * a sleeping service's 5-minute idle window, so the sweep alone never keeps
 * the visits service awake. An ended sandbox is signed out at once; its rows
 * are gone within this many minutes.
 */
export const SANDBOX_SWEEP_EVERY_MINUTES = 10;

/** At most this many sandboxes are live; a new one ends the oldest. */
export const SANDBOX_MAX_LIVE = 150;

/** New sandboxes per visitor (keyed by network address) per hour. */
export const SANDBOX_CREATES_PER_CLIENT_PER_HOUR = 5;

/** New sandboxes per hour from everyone together: the backstop when addresses lie. */
export const SANDBOX_CREATES_PER_HOUR = 300;

/** Sandboxes one sweep deletes at most; the rest wait for the next one. */
export const SANDBOX_PURGES_PER_SWEEP = 25;

/**
 * Sandbox sign-ins get addresses under this reserved domain (`.example`,
 * RFC 2606): never a real mailbox, and never one of the shared demo accounts.
 */
export const SANDBOX_EMAIL_DOMAIN = 'sandbox.launch-clinic.example';

export const isSandboxEmail = (email: string | undefined | null): boolean =>
  typeof email === 'string' &&
  email.toLowerCase().endsWith(`@${SANDBOX_EMAIL_DOMAIN}`);

/** The three ways to try the demo, the same three as the shared demo accounts. */
export const SANDBOX_ROLES = ['maple', 'harbor', 'both'] as const;
export type SandboxRole = (typeof SANDBOX_ROLES)[number];

/** Every service's route that deletes one sandbox's rows (HMAC between services). */
export const SANDBOX_ROUTER_BASE = '/internal/demo-sandbox';
export const SANDBOX_PURGE_PATH = `${SANDBOX_ROUTER_BASE}/purge`;
