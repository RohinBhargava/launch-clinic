import { generateHmacAuthHeaders } from '@forklaunch/core/http';
import {
  DEMO_ALLOWED_AUTH_PATHS,
  DEMO_DISABLED_AUTH_PATHS
} from '../domain/utils/demoLock.util';
import {
  cleanupTestDatabase,
  clearDatabase,
  setupTestDatabase,
  TestSetupResult
} from './test-utils';

// The public demo: sign-up and clinic creation are closed (DEMO_LOCKED), and
// the demo sign-ins and clinics are still created by the seed, on the server.
const PASSWORDS = {
  DEMO_MAPLE_PASSWORD: 'test-maple-password',
  DEMO_HARBOR_PASSWORD: 'test-harbor-password',
  DEMO_BOTH_PASSWORD: 'test-both-password'
};
const ORIGIN = 'http://localhost:3000';

describe('locked demo', () => {
  let orm: TestSetupResult['orm'];
  let auth: import('../auth').BetterAuth;

  const request = (path: string, body?: unknown, cookie?: string) =>
    auth.handler(
      new Request(`http://localhost:8000/api/auth${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          origin: ORIGIN,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
          ...(cookie ? { cookie } : {})
        },
        body: body === undefined ? undefined : JSON.stringify(body)
      })
    );
  const signIn = async (email: string, password: string) => {
    const { withAuthEncryptionPolicy } = await import(
      '../domain/utils/authEncryptionPolicy.util'
    );
    const response = await withAuthEncryptionPolicy(() =>
      request('/sign-in/email', { email, password })
    );
    return {
      status: response.status,
      cookie: response.headers
        .getSetCookie()
        .map((cookie) => cookie.split(';')[0])
        .join('; ')
    };
  };

  beforeAll(async () => {
    process.env.DEMO_LOCKED = 'true';
    process.env.CORS_ORIGINS = ORIGIN;
    process.env.BETTER_AUTH_URL = 'http://localhost:8000';
    Object.assign(process.env, PASSWORDS);
    const setup = await setupTestDatabase();
    orm = setup.orm;
    const { ci, tokens } = await import('../bootstrapper');
    auth = ci.resolve(tokens.BetterAuth) as import('../auth').BetterAuth;
  });

  beforeEach(async () => {
    await clearDatabase({ orm });
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  it('accounts for every Better Auth route: each is allowed or closed', () => {
    const served = new Set(
      Object.values(auth.api)
        .map((endpoint) => (endpoint as { path?: string }).path)
        .filter((path): path is string => Boolean(path))
    );
    const allowed = new Set<string>(DEMO_ALLOWED_AUTH_PATHS);
    const closed = new Set<string>(DEMO_DISABLED_AUTH_PATHS);
    // Server-only actions have no route; the seed uses them.
    const serverOnly = new Set(['/organization/add-member']);
    const unaccounted = [...served].filter(
      (path) => !allowed.has(path) && !closed.has(path) && !serverOnly.has(path)
    );
    expect(unaccounted).toEqual([]);
    expect([...allowed].filter((path) => closed.has(path))).toEqual([]);
  });

  it('refuses sign-up and clinic creation, and the seed still creates the demo', async () => {
    const signUp = await request('/sign-up/email', {
      email: 'stranger@example.com',
      password: 'a-long-password-1',
      name: 'A Stranger',
      firstName: 'A',
      lastName: 'Stranger'
    });
    expect(signUp.status).toBe(404);

    const { seedDemoRoute } = await import('../api/routes/demo.routes');
    const seed = () =>
      seedDemoRoute.sdk.seedDemo({
        body: {},
        headers: generateHmacAuthHeaders({
          secretKey: process.env.HMAC_SECRET_KEY as string,
          method: 'POST',
          path: '/internal/demo/seed',
          body: {}
        })
      });
    const first = await seed();
    expect(first.code).toBe(200);
    if (first.code !== 200) return;
    expect(first.response).toMatchObject({
      usersCreated: 3,
      clinicsCreated: 2,
      membershipsAdded: 2
    });
    expect(first.response.organizations.maple).toBeTruthy();
    expect(first.response.organizations.harbor).not.toBe(
      first.response.organizations.maple
    );

    // Running it again changes nothing.
    const second = await seed();
    expect(second.code === 200 && second.response).toMatchObject({
      usersCreated: 0,
      usersAlreadyThere: 3,
      passwordsRestored: 0,
      clinicsCreated: 0,
      membershipsAdded: 0,
      membershipsRemoved: 0,
      organizations: first.response.organizations
    });

    // A demo user signs in with the configured password...
    const maple = await signIn(
      'maple.frontdesk@example.com',
      PASSWORDS.DEMO_MAPLE_PASSWORD
    );
    expect(maple.status).toBe(200);
    expect(
      (await signIn('maple.frontdesk@example.com', 'not-the-password')).status
    ).toBe(401);
    // ...and still cannot create a clinic or change the shared account.
    for (const [path, body] of [
      ['/organization/create', { name: 'Mine', slug: 'mine' }],
      [
        '/change-password',
        {
          currentPassword: PASSWORDS.DEMO_MAPLE_PASSWORD,
          newPassword: 'another-long-password'
        }
      ],
      ['/delete-user', {}],
      ['/revoke-other-sessions', {}]
    ] as const)
      expect((await request(path, body, maple.cookie)).status).toBe(404);
  });
});
