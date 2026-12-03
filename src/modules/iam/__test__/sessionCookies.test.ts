import { describe, expect, it } from 'vitest';
import { PROFILE_FIELD_LIMITS, sessionCookiePolicy, userAdditionalFields } from '../auth';

describe('session cookies are HttpOnly, Secure and SameSite', () => {
  it('are Secure in production even when the base URL is http behind a proxy', () => {
    const policy = sessionCookiePolicy('http://iam:8000', 'production');
    expect(policy.useSecureCookies).toBe(true);
    expect(policy.defaultCookieAttributes).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      secure: true
    });
  });

  it('are Secure wherever the service is served over https', () => {
    expect(sessionCookiePolicy('https://clinic.example', 'development').defaultCookieAttributes.secure).toBe(true);
  });

  it('stay HttpOnly and SameSite on plain-http local development', () => {
    const policy = sessionCookiePolicy('http://localhost:8000', 'development');
    expect(policy.defaultCookieAttributes).toMatchObject({ httpOnly: true, sameSite: 'lax', secure: false });
  });
});

describe('profile fields have length limits', () => {
  const validate = (field: keyof typeof userAdditionalFields, value: string) =>
    userAdditionalFields[field].validator.input['~standard'].validate(value);

  it('refuses a name longer than the limit', async () => {
    const result = await validate('firstName', 'a'.repeat(PROFILE_FIELD_LIMITS.name + 1));
    expect('issues' in result && result.issues).toBeTruthy();
  });

  it('accepts a normal name and phone number', async () => {
    expect('issues' in (await validate('lastName', 'Lovelace'))).toBe(false);
    expect('issues' in (await validate('phoneNumber', '+14155550100'))).toBe(false);
  });
});
