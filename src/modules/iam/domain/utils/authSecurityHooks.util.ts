import { createHmac } from 'node:crypto';
import type { OpenTelemetryCollector } from '@forklaunch/core/http';
import { getEnvVar } from '@forklaunch/common';
import { type Metrics, recordSecurityEvent } from '@launch-clinic/monitoring';
import { createAuthMiddleware, getIP, isAPIError } from 'better-auth/api';

/** Paths whose failures are security events, and the event each one raises. */
const FAILURE_EVENTS: Record<string, string> = {
  '/sign-in/email': 'auth.sign_in_failed',
  '/two-factor/verify-totp': 'auth.two_factor_failed',
  '/two-factor/verify-backup-code': 'auth.two_factor_failed',
  '/change-password': 'auth.password_change_failed',
  '/reset-password': 'auth.password_reset_failed'
};

/** Successful changes worth an audit line of their own. */
const SUCCESS_EVENTS: Record<string, string> = {
  '/change-password': 'auth.password_changed',
  '/reset-password': 'auth.password_reset',
  '/two-factor/enable': 'auth.two_factor_enabled',
  '/two-factor/disable': 'auth.two_factor_disabled'
};

/**
 * A keyed hash of the address someone tried to sign in with: the same
 * address always gives the same value, so repeated attempts against one
 * account can be grouped, but the address itself never reaches the logs.
 */
export function accountFingerprint(
  identifier: unknown,
  key = getEnvVar('HMAC_SECRET_KEY') ?? ''
): string | undefined {
  if (typeof identifier !== 'string' || identifier.length === 0) return undefined;
  return createHmac('sha256', key)
    .update(identifier.trim().toLowerCase())
    .digest('hex')
    .slice(0, 16);
}

type HookContext = {
  path?: string;
  body?: unknown;
  request?: Request;
  headers?: Headers;
  context: {
    returned?: unknown;
    options: Parameters<typeof getIP>[1];
    session?: { user?: { id?: string } } | null;
    newSession?: { user?: { id?: string } } | null;
  };
};

const bodyField = (body: unknown, key: string): unknown =>
  body && typeof body === 'object'
    ? (body as Record<string, unknown>)[key]
    : undefined;

/** Pulls what a security event may carry out of a Better Auth hook context. */
export function securityEventFor(ctx: HookContext):
  | {
      type: string;
      severity: 'low' | 'medium';
      attributes: Record<string, string | number | undefined>;
    }
  | undefined {
  const path = ctx.path ?? '';
  const returned = ctx.context.returned;
  const source = ctx.request ?? ctx.headers;
  const clientIp = source ? (getIP(source, ctx.context.options) ?? undefined) : undefined;
  if (isAPIError(returned)) {
    const type = FAILURE_EVENTS[path];
    if (!type) return undefined;
    const code =
      returned.body && typeof returned.body === 'object'
        ? (returned.body as { code?: unknown }).code
        : undefined;
    return {
      type,
      severity: 'medium',
      attributes: {
        'auth.path': path,
        'auth.account_hash': accountFingerprint(bodyField(ctx.body, 'email')),
        'auth.user_id': ctx.context.session?.user?.id,
        'client.address': clientIp,
        'http.response.status_code': returned.statusCode,
        'auth.reason': typeof code === 'string' ? code : undefined
      }
    };
  }
  const type = SUCCESS_EVENTS[path];
  if (!type) return undefined;
  return {
    type,
    severity: 'low',
    attributes: {
      'auth.path': path,
      'auth.user_id':
        ctx.context.session?.user?.id ?? ctx.context.newSession?.user?.id,
      'client.address': clientIp
    }
  };
}

/**
 * Sign-up answers an address that already has an account with a stand-in
 * user (`autoSignIn: false`, see auth.ts). Better Auth fills the stand-in's
 * unset optional fields with null, while a real new account leaves them out;
 * dropping nulls makes the two responses the same shape.
 */
export function withoutNullFields<T extends Record<string, unknown>>(
  user: T
): Partial<T> {
  return Object.fromEntries(
    Object.entries(user).filter(([, value]) => value !== null)
  ) as Partial<T>;
}

/**
 * Better Auth hooks for account security:
 * - sign-up responses look the same whether or not the address is taken;
 * - every password change ends the user's other sessions;
 * - failed sign-ins, failed second-factor checks and password changes are
 *   logged as named security events (hashed account, client IP, reason) and
 *   counted, so password guessing can be seen and alerted on.
 */
export function createAuthSecurityHooks(
  openTelemetryCollector: OpenTelemetryCollector<Metrics>
) {
  return {
    before: createAuthMiddleware(async (ctx) => {
      if (
        ctx.path === '/change-password' &&
        ctx.body &&
        typeof ctx.body === 'object'
      ) {
        return {
          context: { body: { ...ctx.body, revokeOtherSessions: true } }
        };
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      const returned = ctx.context.returned as
        | { token?: unknown; user?: Record<string, unknown> }
        | undefined;
      if (
        ctx.path === '/sign-up/email' &&
        !isAPIError(returned) &&
        returned &&
        typeof returned === 'object' &&
        returned.user &&
        typeof returned.user === 'object'
      ) {
        return ctx.json({
          token: returned.token ?? null,
          user: withoutNullFields(returned.user)
        });
      }
      try {
        const event = securityEventFor(ctx as unknown as HookContext);
        if (event) {
          recordSecurityEvent(
            openTelemetryCollector,
            event.type,
            event.severity,
            event.attributes
          );
        }
      } catch (error) {
        openTelemetryCollector.warn('[IAM] Could not record a security event', {
          path: ctx.path,
          error: error instanceof Error ? error.message : String(error)
        });
      }
    })
  };
}
