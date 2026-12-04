import { describe, expect, it } from 'vitest';
import { APIError } from 'better-auth/api';
import { recordRef } from '@launch-clinic/monitoring';
import {
  accountFingerprint,
  securityEventFor,
  withoutNullFields,
  standInUser
} from '../domain/utils/authSecurityHooks.util';
import { apiDocsEnabled } from '../domain/utils/apiDocs.util';
import { enabledSocialProviders } from '../api/controllers/authCallbacks.controller';
import type { BetterAuth } from '../auth';

const headers = new Headers({ 'x-forwarded-for': '203.0.113.7' });
const options = {} as never;

describe('auth security events', () => {
  it('logs a failed sign-in with a hashed account and the client address, never the password', () => {
    const event = securityEventFor({
      path: '/sign-in/email',
      body: { email: 'Ada@Example.com', password: 'hunter22' },
      headers,
      context: {
        returned: new APIError('UNAUTHORIZED', {
          message: 'Invalid email or password',
          code: 'INVALID_EMAIL_OR_PASSWORD'
        }),
        options
      }
    });
    expect(event?.type).toBe('auth.sign_in_failed');
    expect(event?.attributes['auth.account_hash']).toBe(
      accountFingerprint('ada@example.com')
    );
    expect(event?.attributes['auth.reason']).toBe('INVALID_EMAIL_OR_PASSWORD');
    expect(JSON.stringify(event)).not.toContain('hunter22');
    expect(JSON.stringify(event)).not.toContain('Example.com');
  });

  it('records a password change and ignores unrelated successes', () => {
    expect(
      securityEventFor({
        path: '/change-password',
        headers,
        context: { returned: { token: 't' }, options, session: { user: { id: 'u1' } } }
      })?.type
    ).toBe('auth.password_changed');
    expect(
      securityEventFor({ path: '/get-session', headers, context: { returned: {}, options } })
    ).toBeUndefined();
  });

  it('records a profile update by the fields it changed, never their values', () => {
    const event = securityEventFor({
      path: '/update-user',
      body: { name: 'Ada Lovelace', image: 'https://example.com/a.png' },
      headers,
      context: { returned: { status: true }, options, session: { user: { id: 'u1' } } }
    });
    expect(event?.type).toBe('auth.profile_updated');
    expect(event?.attributes['auth.actor_user_ref']).toBe(recordRef('u1'));
    expect(JSON.stringify(event)).not.toContain('"u1"');
    expect(event?.attributes['auth.changed_fields']).toBe('image,name');
    expect(JSON.stringify(event)).not.toContain('Lovelace');
  });

  it('fingerprints are stable, keyed and short', () => {
    expect(accountFingerprint('a@b.co', 'k1')).toBe(accountFingerprint(' A@B.CO ', 'k1'));
    expect(accountFingerprint('a@b.co', 'k1')).not.toBe(accountFingerprint('a@b.co', 'k2'));
    expect(accountFingerprint('a@b.co', 'k1')).toHaveLength(16);
    expect(accountFingerprint(undefined)).toBeUndefined();
  });

  it('gives the stand-in and a real new user the same shape', () => {
    expect(
      withoutNullFields({ id: '1', email: 'a', image: null, phoneNumber: null })
    ).toEqual({ id: '1', email: 'a' });
  });
});

describe('API reference exposure', () => {
  it('is always off in production, on in development unless turned off', () => {
    expect(apiDocsEnabled({ NODE_ENV: 'production' })).toBe(false);
    expect(apiDocsEnabled({ NODE_ENV: 'production', API_DOCS_ENABLED: 'true' })).toBe(false);
    expect(apiDocsEnabled({ NODE_ENV: 'development' })).toBe(true);
    expect(apiDocsEnabled({ NODE_ENV: 'development', API_DOCS_ENABLED: 'false' })).toBe(false);
  });
});

describe('Sign-up for an address that is taken', () => {
  it('answers with a stand-in shaped like a new account', () => {
    const user = standInUser({
      email: ' Ada@Example.com ',
      name: 'Ada',
      firstName: 'Ada',
      lastName: 'Lovelace',
      password: 'secret-password'
    });
    expect(user.email).toBe('ada@example.com');
    expect(user).toMatchObject({ name: 'Ada', firstName: 'Ada', lastName: 'Lovelace', emailVerified: false });
    expect(typeof user.id).toBe('string');
    expect(user).not.toHaveProperty('password');
    expect(user).not.toHaveProperty('phoneNumber');
  });
});

describe('OAuth popup providers', () => {
  it('lists only configured, enabled providers', () => {
    const auth = {
      options: {
        socialProviders: { google: { enabled: true }, github: { enabled: false } }
      }
    } as unknown as BetterAuth;
    expect(enabledSocialProviders(auth)).toEqual(['google']);
  });
});
