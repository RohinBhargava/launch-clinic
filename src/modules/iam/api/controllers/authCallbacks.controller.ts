import { randomBytes } from 'node:crypto';
import { handlers, schemaValidator } from '@launch-clinic/core';
import { authCallbacksContract } from '../contracts/authCallbacks.contract';
import type { BetterAuth } from '../../auth';
import {
  scriptJson,
  trustedCallbackUrl
} from '../../domain/utils/betterAuthRedirect.util';

/** How long the server-side session lookups may take before the hand-back fails. */
export const AUTH_CALLBACK_FETCH_TIMEOUT_MS = 5_000;

type AuthCallbackDependencies = {
  auth: BetterAuth;
  /** Better Auth's resolved base URL, without a trailing slash. */
  authBaseURL: string;
  /** Better Auth's base path, without a trailing slash. */
  authBasePath: string;
  fetchImpl?: typeof fetch;
};

/** Social providers that are configured and enabled on this instance. */
export function enabledSocialProviders(auth: BetterAuth): string[] {
  const providers = (auth.options.socialProviders ?? {}) as Record<
    string,
    { enabled?: boolean } | undefined
  >;
  return Object.entries(providers)
    .filter(([, config]) => config && config.enabled !== false)
    .map(([id]) => id);
}

export function createAuthCallbackHandlers({
  auth,
  authBaseURL,
  authBasePath,
  fetchImpl = fetch
}: AuthCallbackDependencies) {
  /**
   * Cookie-less test-auth callback: reads the session Better Auth just set,
   * clears the cookie so the test flow does not replace the main app's
   * session, and hands the result to the dashboard's callback page in the URL
   * fragment (the format its test console reads; a fragment is never sent to
   * a server).
   */
  const testCallback = handlers.get(
    schemaValidator,
    authCallbacksContract.testCallback.path,
    authCallbacksContract.testCallback.details,
    async (req, res) => {
      const authContext = await auth.$context;
      const callback = trustedCallbackUrl(req.query.callbackUrl, authContext);
      if (!callback) {
        res.status(400).send('Invalid callbackUrl');
        return;
      }
      const cookie = req.headers.cookie || '';
      const lookup = (path: string) =>
        fetchImpl(`${authBaseURL}${path}`, {
          headers: { cookie },
          signal: AbortSignal.timeout(AUTH_CALLBACK_FETCH_TIMEOUT_MS)
        });

      let tokenRes: Response, sessionRes: Response;
      try {
        [tokenRes, sessionRes] = await Promise.all([
          lookup('/token'),
          lookup('/get-session')
        ]);
      } catch {
        res.status(502).send('Could not read the new session');
        return;
      }

      let token = '',
        sessionToken = '',
        email = '';
      if (tokenRes.ok) {
        const data = (await tokenRes.json()) as { token?: string };
        token = data.token || '';
      }
      if (sessionRes.ok) {
        const data = (await sessionRes.json()) as {
          user?: { email?: string };
          session?: { token?: string };
        } | null;
        email = data?.user?.email || '';
        sessionToken = data?.session?.token || '';
      }

      const sessionCookie = authContext.authCookies.sessionToken;
      const cookiePath = sessionCookie.attributes.path ?? '/';
      const cookieDomain = sessionCookie.attributes.domain;
      res.setHeader(
        'Set-Cookie',
        `${sessionCookie.name}=; Path=${cookiePath}; Max-Age=0; HttpOnly; SameSite=Lax` +
          (sessionCookie.attributes.secure ? '; Secure' : '') +
          (cookieDomain ? `; Domain=${cookieDomain}` : '')
      );
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Referrer-Policy', 'no-referrer');

      if (!token || !sessionToken || !email) {
        callback.hash = new URLSearchParams({
          error: 'Sign-in did not complete'
        }).toString();
      } else {
        callback.hash = new URLSearchParams({
          token,
          sessionToken,
          email
        }).toString();
      }
      res.setHeader('Location', callback.href);
      res.status(302).send('');
    }
  );

  /** Serves a page that starts a social or SSO sign-in from an OAuth popup. */
  const oauthRedirect = handlers.get(
    schemaValidator,
    authCallbacksContract.oauthRedirect.path,
    authCallbacksContract.oauthRedirect.details,
    async (req, res) => {
      const authContext = await auth.$context;
      const callback = trustedCallbackUrl(req.query.callbackURL, authContext);
      if (!callback) {
        res.status(400).send('Invalid callbackURL');
        return;
      }
      const sso = req.query.endpoint === 'sso';
      if (sso && !req.query.organizationId) {
        res.status(400).send('organizationId is required for SSO');
        return;
      }
      if (
        !sso &&
        (!req.query.provider ||
          !enabledSocialProviders(auth).includes(req.query.provider))
      ) {
        res.status(400).send('Unknown provider');
        return;
      }

      const endpoint = sso
        ? `${authBasePath}/sign-in/sso`
        : `${authBasePath}/sign-in/social`;
      const intermediateCallbackURL = `${authBaseURL}/test-callback?callbackUrl=${encodeURIComponent(callback.href)}`;
      const body = sso
        ? {
            organizationId: req.query.organizationId,
            callbackURL: intermediateCallbackURL
          }
        : { provider: req.query.provider, callbackURL: intermediateCallbackURL };

      res.setHeader('Cache-Control', 'no-store');
      // The framework's send() labels every string body text/plain, which a
      // browser would show as source; end() writes the page as HTML.
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      const nonce = randomBytes(16).toString('base64');
      res.setHeader(
        'Content-Security-Policy',
        `default-src 'none'; script-src 'nonce-${nonce}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`
      );
      res.status(200);
      res.end(`<!DOCTYPE html><html><body><p>Redirecting…</p><script nonce="${nonce}">
    fetch(${scriptJson(endpoint)}, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: ${scriptJson(JSON.stringify(body))},
      credentials: 'include',
      signal: AbortSignal.timeout(15000),
    })
    .then(function(r) { return r.json(); })
    .then(function(data) {
      if (data.url) window.location.href = data.url;
      else document.body.innerText = 'Error: ' + JSON.stringify(data);
    })
    .catch(function(e) { document.body.innerText = 'Error: ' + e.message; });
  </script></body></html>`);
    }
  );

  return { testCallback, oauthRedirect };
}
