import {
  literal,
  optional,
  string,
  union,
  uuid
} from '@forklaunch/validator/zod';

const callbackUrl = string.min(1).max(2048);

/**
 * The two pages Better Auth's delegated surface declares as callbacks
 * (`auth.surface.ts`). They are mounted under the Better Auth base path, ahead
 * of its catch-all, through ForkLaunch handlers so each request gets a request
 * id, a span and validated query parameters.
 */
export const authCallbacksContract = {
  testCallback: {
    method: 'get',
    path: '/test-callback',
    operationId: 'authCallbacks.testCallback',
    details: {
      name: 'TestAuthCallback',
      access: 'public',
      summary:
        'Hands a completed social or magic-link sign-in back to the ForkLaunch dashboard test console',
      query: {
        callbackUrl
      },
      responseHeaders: {
        'Set-Cookie': optional(string),
        'Cache-Control': optional(string),
        'Referrer-Policy': optional(string),
        Location: optional(string)
      },
      responses: {
        302: string,
        400: string,
        502: string
      }
    }
  },
  oauthRedirect: {
    method: 'get',
    path: '/oauth-redirect',
    operationId: 'authCallbacks.oauthRedirect',
    details: {
      name: 'OAuthRedirect',
      access: 'public',
      summary: 'Starts a social or SSO sign-in from a popup window',
      query: {
        callbackURL: callbackUrl,
        endpoint: optional(union([literal('social'), literal('sso')])),
        provider: optional(string.min(1).max(64)),
        organizationId: optional(uuid)
      },
      responseHeaders: {
        'Cache-Control': optional(string),
        'Content-Type': optional(string),
        'Content-Security-Policy': optional(string)
      },
      responses: {
        200: {
          contentType: 'text/html',
          text: string
        },
        400: string
      }
    }
  }
} as const;
