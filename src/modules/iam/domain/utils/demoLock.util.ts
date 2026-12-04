import { getEnvVar } from '@forklaunch/common';

// A public demo must not let strangers create accounts or clinics, or change
// the demo accounts everyone shares. DEMO_LOCKED=true closes all of that; left
// unset (local development) everything stays open.
export const isDemoLocked = (): boolean =>
  (getEnvVar('DEMO_LOCKED') ?? '').trim().toLowerCase() === 'true';

// What a visitor signed in as a shared demo account may still call when the
// demo is locked: sign in and out, read the session, get a token, list and
// pick a clinic. Paths are Better Auth's, under its base path.
export const DEMO_ALLOWED_AUTH_PATHS = [
  '/sign-in/email',
  '/sign-out',
  '/get-session',
  '/token',
  '/jwks',
  '/ok',
  '/error',
  '/organization/list',
  '/organization/set-active',
  '/organization/get-full-organization',
  '/organization/get-organization',
  '/organization/get-active-member',
  '/organization/get-active-member-role',
  '/organization/list-members',
  '/organization/has-permission'
] as const;

// Everything else Better Auth serves with this app's plugins, closed when the
// demo is locked (Better Auth's `disabledPaths` answers 404 for each). They
// either create or change accounts and clinics, or show one visitor another
// visitor's session (the accounts are shared). `__test__/demoLock.test.ts`
// fails when a Better Auth upgrade adds a path that is in neither list.
export const DEMO_DISABLED_AUTH_PATHS = [
  // accounts
  '/sign-up/email',
  '/sign-in/social',
  '/callback/:id',
  '/link-social',
  '/unlink-account',
  '/list-accounts',
  '/account-info',
  '/get-access-token',
  '/refresh-token',
  '/change-email',
  '/change-password',
  '/verify-password',
  '/update-user',
  '/delete-user',
  '/delete-user/callback',
  '/close-account',
  '/request-password-reset',
  '/reset-password',
  '/reset-password/:token',
  '/send-verification-email',
  '/verify-email',
  // a second factor on a shared account would lock every other visitor out
  '/two-factor/get-totp-uri',
  '/two-factor/verify-totp',
  '/two-factor/send-otp',
  '/two-factor/verify-otp',
  '/two-factor/verify-backup-code',
  '/two-factor/generate-backup-codes',
  '/two-factor/enable',
  '/two-factor/disable',
  // other visitors' sessions on the shared accounts
  '/list-sessions',
  '/revoke-session',
  '/revoke-sessions',
  '/revoke-other-sessions',
  '/update-session',
  // clinics, members, invitations, roles and teams
  '/organization/create',
  '/organization/check-slug',
  '/organization/update',
  '/organization/delete',
  '/organization/leave',
  '/organization/invite-member',
  '/organization/cancel-invitation',
  '/organization/accept-invitation',
  '/organization/reject-invitation',
  '/organization/get-invitation',
  '/organization/list-invitations',
  '/organization/list-user-invitations',
  '/organization/remove-member',
  '/organization/update-member-role',
  '/organization/create-role',
  '/organization/update-role',
  '/organization/delete-role',
  '/organization/get-role',
  '/organization/list-roles',
  '/organization/create-team',
  '/organization/update-team',
  '/organization/remove-team',
  '/organization/add-team-member',
  '/organization/remove-team-member',
  '/organization/set-active-team',
  '/organization/list-teams',
  '/organization/list-team-members',
  '/organization/list-user-teams',
  // generated API reference of the sign-in service
  '/open-api/generate-schema',
  '/reference'
] as const;
