import { createAuthClient } from 'better-auth/react';
import { inferAdditionalFields, jwtClient, organizationClient, twoFactorClient } from 'better-auth/client/plugins';
// Only a public service address belongs here. Sessions use server cookies.
// VITE_IAM_URL may be a full address, a path on this website (a preview is
// served under one) or empty (a published website reaches IAM on its own
// address). The sign-in client accepts only a full address, so resolve it
// against the page.
export const iamAddress = (setting: string | undefined, page: string) =>
  new URL(`${(setting || '').replace(/\/+$/, '')}/api/auth`, page).href;
// In local development an unset address means the IAM service on its usual port.
const iamSetting = import.meta.env.VITE_IAM_URL ?? (import.meta.env.DEV ? 'http://localhost:8000' : '');
export const auth = createAuthClient({
  baseURL: iamAddress(iamSetting, window.location.origin),
  plugins: [
    jwtClient(),
    // A clinic is an organization in IAM. Every other service needs one to be active.
    organizationClient(),
    // Accounts with an authenticator app finish sign-in with a six-digit code.
    twoFactorClient(),
    // IAM requires a first and last name when an account is created.
    inferAdditionalFields({
      user: { firstName: { type: 'string' }, lastName: { type: 'string' } },
    }),
  ],
});
