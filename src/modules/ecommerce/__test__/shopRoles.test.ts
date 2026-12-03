import {
  cleanupTestDatabase,
  setupTestDatabase,
  signInAs,
  startShopApp,
  stopShopApp,
  TestSetupResult
} from './test-utils';

// Roles come from the caller's clinic membership (IAM); here they are read
// from the signed test token the same way.
describe('shop role gates', () => {
  let setup: TestSetupResult;
  let baseUrl: string;

  beforeAll(async () => {
    setup = await setupTestDatabase();
    baseUrl = await startShopApp();
  });

  afterAll(async () => {
    stopShopApp();
    await cleanupTestDatabase();
  });

  const onboarding = (authorization: string) =>
    fetch(`${baseUrl}/shop/payments/onboarding-link`, {
      method: 'POST',
      headers: { authorization, 'content-type': 'application/json' },
      body: JSON.stringify({ returnUrl: 'http://localhost:5173/#/shop' })
    });

  it('refuses payments onboarding to a viewer and to front-desk staff (editor)', async () => {
    for (const role of ['viewer', 'editor'] as const) {
      const response = await onboarding(await signInAs(setup, role));
      expect(response.status).toBe(403);
    }
  });

  it('lets a clinic owner or admin past the role gate', async () => {
    for (const role of ['admin', 'owner'] as const) {
      const response = await onboarding(await signInAs(setup, role));
      expect([401, 403]).not.toContain(response.status);
    }
  });

  it('lets any member of the clinic shop', async () => {
    const response = await fetch(`${baseUrl}/shop/catalog`, {
      headers: { authorization: await signInAs(setup, 'viewer') }
    });
    expect(response.status).toBe(200);
  });

  it('refuses a caller with no clinic role', async () => {
    const token = await setup.jwt!.bearer({
      sub: crypto.randomUUID(),
      sessionId: crypto.randomUUID(),
      activeOrganizationId: crypto.randomUUID(),
      roles: []
    });
    const response = await fetch(`${baseUrl}/shop/catalog`, {
      headers: { authorization: token }
    });
    expect(response.status).toBe(403);
  });
});
