import { createHmac } from 'crypto';
import {
  isPrivateNetworkHost,
  plaintextAllowedFor
} from '../domain/utils/pricingClient.util';
import { isMadeUpContact } from '../domain/services/patients.service';
import {
  call,
  cleanupTestDatabase,
  clearDatabase,
  CLINIC_A,
  CLINIC_B,
  mockPatientData,
  mockVisitData,
  SCHEDULE_SECRET,
  setupTestDatabase,
  signIn,
  startTestApp,
  TestSetupResult
} from './test-utils';

// The other services' demo seeds are other modules; here they are stand-ins.
// IAM answers with the two clinics the sample data is written into.
const stubs = vi.hoisted(() => ({ seed: vi.fn() }));
vi.mock('../domain/utils/demoPeerClient.util', () => ({
  createDemoPeerClient: () => ({ has: () => true, seed: stubs.seed })
}));

const DEMO_SEED_SECRET = 'test-demo-seed-secret';
const signed = (path: string, secret: string, ageSeconds = 0) => {
  const name = 'demo';
  const timestamp = String(Math.floor(Date.now() / 1000) - ageSeconds);
  // A hand-run call uses x-demo-seed* headers; the platform's own use x-forklaunch-schedule*.
  const prefix =
    secret === DEMO_SEED_SECRET ? 'x-demo-seed' : 'x-forklaunch-schedule';
  return {
    [prefix]: name,
    [`${prefix}-timestamp`]: timestamp,
    [`${prefix}-signature`]: createHmac('sha256', secret)
      .update(`${timestamp}.POST.${path}.${name}`)
      .digest('hex')
  };
};
const SEED = '/internal/demo/seed';
const RESET = '/internal/demo/reset';

describe('demo seed and reset', () => {
  let setup: TestSetupResult;

  beforeAll(async () => {
    process.env.DEMO_SEED_SECRET = DEMO_SEED_SECRET;
    setup = await setupTestDatabase();
    await startTestApp();
  });

  beforeEach(async () => {
    await clearDatabase({ orm: setup.orm });
    stubs.seed.mockReset();
    stubs.seed.mockImplementation(async (service: string) =>
      service === 'iam'
        ? {
            usersCreated: 3,
            clinicsCreated: 2,
            organizations: { maple: CLINIC_A, harbor: CLINIC_B }
          }
        : service === 'ecommerce'
          ? { productsImported: 8, cartsCleared: 0 }
          : { diagnosisCodes: 14 }
    );
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  it('is closed in production unless the deployment is the locked public demo', async () => {
    const saved = { NODE_ENV: process.env.NODE_ENV, DEMO_LOCKED: process.env.DEMO_LOCKED };
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.DEMO_LOCKED;
      for (const path of [SEED, RESET]) {
        expect(
          (await call('POST', path, { headers: signed(path, DEMO_SEED_SECRET) })).status
        ).toBe(404);
      }
      expect(stubs.seed).not.toHaveBeenCalled();
      process.env.DEMO_LOCKED = 'true';
      expect(
        (await call('POST', SEED, { headers: signed(SEED, DEMO_SEED_SECRET) })).status
      ).not.toBe(404);
    } finally {
      process.env.NODE_ENV = saved.NODE_ENV;
      if (saved.DEMO_LOCKED === undefined) delete process.env.DEMO_LOCKED;
      else process.env.DEMO_LOCKED = saved.DEMO_LOCKED;
    }
  });

  it('refuses a call that is unsigned, wrongly signed, stale or a user session', async () => {
    for (const path of [SEED, RESET]) {
      expect((await call('POST', path)).status).toBe(401);
      expect(
        (await call('POST', path, { headers: signed(path, 'wrong-secret') }))
          .status
      ).toBe(401);
      expect(
        (
          await call('POST', path, {
            headers: signed(path, DEMO_SEED_SECRET, 3600)
          })
        ).status
      ).toBe(401);
      // A signature made for the other path does not carry over.
      expect(
        (
          await call('POST', path, {
            headers: signed(path === SEED ? RESET : SEED, DEMO_SEED_SECRET)
          })
        ).status
      ).toBe(401);
      expect(
        (
          await call('POST', path, {
            authorization: await signIn(setup, CLINIC_A)
          })
        ).status
      ).toBe(401);
    }
    expect(stubs.seed).not.toHaveBeenCalled();
  });

  it('seeds both clinics, is safe to repeat, and keeps what people added', async () => {
    const first = await call('POST', SEED, {
      headers: signed(SEED, DEMO_SEED_SECRET)
    });
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({
      ok: true,
      mode: 'seed',
      iam: { status: 'ok' },
      visits: { status: 'ok' },
      shop: { status: 'ok' },
      codes: { status: 'ok' }
    });

    const maple = await signIn(setup, CLINIC_A);
    const harbor = await signIn(setup, CLINIC_B);
    expect((await call('GET', '/patients', { authorization: maple })).body).toHaveLength(3);
    const visits = (await call('GET', '/visits', { authorization: maple })).body;
    expect(visits).toHaveLength(8);
    expect((await call('GET', '/visits', { authorization: harbor })).body).toHaveLength(6);
    // Dates are relative to now: the scheduled sample visits are near today.
    const soon = visits.filter(
      (visit: { status: string; scheduledAt: string }) =>
        visit.status === 'scheduled' &&
        Math.abs(new Date(visit.scheduledAt).getTime() - Date.now()) <
          48 * 3600_000
    );
    expect(soon.length).toBeGreaterThanOrEqual(5);

    const added = await call('POST', '/patients', {
      authorization: maple,
      body: mockPatientData
    });
    await call('POST', '/visits', {
      authorization: maple,
      body: mockVisitData(added.body.id)
    });
    // The platform's own schedule signature is accepted too.
    const again = await call('POST', SEED, {
      headers: signed(SEED, SCHEDULE_SECRET)
    });
    expect(again.status).toBe(200);
    expect((await call('GET', '/patients', { authorization: maple })).body).toHaveLength(4);
    expect((await call('GET', '/visits', { authorization: maple })).body).toHaveLength(9);
  });

  it('reset puts the clinic back: added rows go, changed sample rows are restored', async () => {
    await call('POST', SEED, { headers: signed(SEED, DEMO_SEED_SECRET) });
    const maple = await signIn(setup, CLINIC_A);
    const added = await call('POST', '/patients', {
      authorization: maple,
      body: mockPatientData
    });
    await call('POST', '/visits', {
      authorization: maple,
      body: mockVisitData(added.body.id)
    });
    const before = (await call('GET', '/visits', { authorization: maple })).body;
    const scheduled = before.find(
      (visit: { status: string }) => visit.status === 'scheduled'
    );
    await call('POST', `/visits/${scheduled.id}/cancel`, { authorization: maple });
    await call('PUT', '/clinic', {
      authorization: maple,
      body: { name: 'Changed', timezone: 'UTC' }
    });

    const reset = await call('POST', RESET, {
      headers: signed(RESET, SCHEDULE_SECRET)
    });
    expect(reset.status).toBe(200);
    expect(reset.body.mode).toBe('reset');
    expect(stubs.seed).toHaveBeenCalledWith('ecommerce', { restore: true });

    expect((await call('GET', '/patients', { authorization: maple })).body).toHaveLength(3);
    const after = (await call('GET', '/visits', { authorization: maple })).body;
    expect(after).toHaveLength(8);
    expect(
      after.find((visit: { id: string }) => visit.id === scheduled.id).status
    ).toBe('scheduled');
    expect((await call('GET', '/clinic', { authorization: maple })).body).toMatchObject({
      name: 'Maple Street Clinic',
      timezone: 'America/Chicago'
    });
  });

  it('answers 502 and says which part failed', async () => {
    stubs.seed.mockImplementation(async (service: string) => {
      if (service === 'iam') throw new Error('iam answered 409: not configured');
      return {};
    });
    const response = await call('POST', SEED, {
      headers: signed(SEED, DEMO_SEED_SECRET)
    });
    expect(response.status).toBe(502);
    expect(response.body).toMatchObject({
      ok: false,
      iam: { status: 'failed' },
      visits: { status: 'skipped' }
    });
  });
});

describe('made-up contact details (public demo)', () => {
  it('accepts only example.com and 555-01xx', () => {
    expect(isMadeUpContact('a.b@example.com', '+12025550143')).toBe(true);
    expect(isMadeUpContact('a.b@gmail.com', '+12025550143')).toBe(false);
    expect(isMadeUpContact('a.b@example.com', '+14155552671')).toBe(false);
    expect(isMadeUpContact('a@example.com.evil.io', '+12025550143')).toBe(false);
  });
});

describe('plain http to the pricing service', () => {
  it('is allowed only inside the private network', () => {
    // how the platform names services to each other
    expect(plaintextAllowedFor('http://pricing:8000', false)).toBe(true);
    expect(
      plaintextAllowedFor('http://pricing.launch-clinic-demo.internal:8600', false)
    ).toBe(true);
    expect(plaintextAllowedFor('http://10.0.3.7:8004', false)).toBe(true);
    // a public name is never opened, with or without the switch off
    expect(
      plaintextAllowedFor('http://pricing.app.forklaunch.com', false)
    ).toBe(false);
    expect(isPrivateNetworkHost('pricing.app.forklaunch.com')).toBe(false);
    expect(isPrivateNetworkHost('8.8.8.8')).toBe(false);
    // https never needs the plaintext allowance
    expect(
      plaintextAllowedFor('https://pricing.app.forklaunch.com', true)
    ).toBe(false);
  });
});
