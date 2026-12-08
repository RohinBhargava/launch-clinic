import crypto, { createHmac, randomUUID } from 'node:crypto';
import { syncBuiltinESMExports } from 'node:module';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { generateHmacAuthHeaders } from '@forklaunch/core/http';
import {
  countRows,
  SANDBOX_AI_ALLOWANCE,
  SANDBOX_AI_ALLOWANCE_UNAVAILABLE,
  SANDBOX_AI_ALLOWANCE_USED,
  SANDBOX_EMAIL_DOMAIN,
  SANDBOX_OWN_EMAIL_LIMIT,
  SANDBOX_OWN_EMAIL_OUTSIDE,
  SANDBOX_OWN_EMAIL_UNAVAILABLE,
  SANDBOX_OWN_EMAIL_USED
} from '@launch-clinic/core';
import type { EntityManager } from '@mikro-orm/core';
import { wrapEmWithTenantContext } from '@forklaunch/core/persistence';
import {
  call,
  cleanupTestDatabase,
  gatewayUrl,
  clearDatabase,
  mockPatientData,
  SCHEDULE_SECRET,
  sentEmails,
  setupTestDatabase,
  signIn,
  startTestApp,
  TestSetupResult
} from './test-utils';

// Demo sandboxes, the visits half: the seed writes a private copy of the
// sample clinics, the clinic walls keep copies apart, and the scheduled sweep
// deletes an ended sandbox here and in every other service (stand-ins here)
// before IAM deletes its sign-ins. The nightly reset of the shared demo
// leaves sandboxes alone.

type Peers = import('../domain/services/demoSandbox.service').SandboxPeers;

const sandbox = () => ({
  sandboxId: randomUUID(),
  organizations: { maple: randomUUID(), harbor: randomUUID() }
});

describe('demo sandboxes (visits)', () => {
  let setup: TestSetupResult;
  let peers: Server;
  let peersUrl = '';
  const received: { path: string; body: Record<string, unknown> }[] = [];
  let due: {
    sandboxId: string;
    organizationIds: string[];
    userIds: string[];
  }[] = [];
  let failing = '';
  let dueDelayMs = 0;

  const service = async (
    urls: Partial<Peers['urls']> = {
      cac: peersUrl,
      ecommerce: peersUrl,
      reminders: peersUrl,
      assistant: peersUrl
    }
  ) => {
    const { DemoSandboxService } =
      await import('../domain/services/demoSandbox.service');
    const { ci, tokens } = await import('../bootstrapper');
    const entityManagerFactory = ci.scopedResolver(tokens.EntityMgr);
    return new DemoSandboxService(
      (organizationId) =>
        entityManagerFactory({ context: { tenantId: organizationId } }),
      ci.resolve(tokens.OtelCollector),
      {
        iamUrl: peersUrl,
        urls: {
          cac: undefined,
          ecommerce: undefined,
          reminders: undefined,
          assistant: undefined,
          ...urls
        },
        hmacSecretKey: process.env.HMAC_SECRET_KEY as string
      }
    );
  };
  const orm = () => {
    if (!setup.orm) throw new Error('The test database did not start');
    return setup.orm;
  };
  const rowsOf = (organizationIds: string[]) =>
    countRows(
      {
        forTenant: (organizationId) =>
          wrapEmWithTenantContext(
            orm().em.fork(),
            organizationId
          ) as EntityManager
      },
      [{ property: 'organizationId', values: organizationIds, tenant: true }]
    );

  // The demo sandbox AI allowance counts in this service's database.
  const sql = (text: string, params: unknown[] = []) =>
    orm().em.fork().getConnection().execute(text, params, 'all') as Promise<
      Record<string, unknown>[]
    >;
  const allowanceCounts = async () =>
    Object.fromEntries(
      (
        await sql(
          'select "sandbox_id", "use", "count" from "demo_sandbox_ai_usage"'
        )
      ).map((row) => [
        `${String(row.sandbox_id)}:${String(row.use)}`,
        Number(row.count)
      ])
    );

  beforeAll(async () => {
    setup = await setupTestDatabase();
    await startTestApp();
    // IAM and the other services, as far as the sweep talks to them.
    peers = createServer((req, res) => {
      let text = '';
      req.on('data', (chunk) => (text += chunk));
      req.on('end', () => {
        const body = text ? JSON.parse(text) : {};
        received.push({ path: req.url ?? '', body });
        const answer = (status: number, value: unknown) => {
          res.writeHead(status, { 'content-type': 'application/json' });
          res.end(JSON.stringify(value));
        };
        if (!req.headers.authorization) return answer(401, 'unsigned');
        if (req.url === '/internal/demo-sandbox/due') {
          setTimeout(() => answer(200, { sandboxes: due }), dueDelayMs);
          return;
        }
        if (req.url === '/internal/demo-sandbox/purge-accounts')
          return answer(200, { rows: { user: 3, organization: 2 } });
        if (failing && req.url === '/internal/demo-sandbox/purge')
          return answer(500, failing);
        return answer(200, { service: 'peer', rows: { cart: 1 } });
      });
    });
    await new Promise<void>((resolve) => peers.listen(0, '127.0.0.1', resolve));
    peersUrl = `http://127.0.0.1:${(peers.address() as AddressInfo).port}`;
  });

  beforeEach(async () => {
    await clearDatabase({ orm: setup.orm });
    received.length = 0;
    due = [];
    failing = '';
    dueDelayMs = 0;
  });

  afterAll(async () => {
    peers?.close();
    await cleanupTestDatabase();
  });

  // The sandbox routes over HTTP, as server.ts mounts them.
  const sandboxApp = async () => {
    const { forklaunchExpress, SchemaValidator } =
      await import('@launch-clinic/core');
    const { surfaceFromTestClaims } = await import('@forklaunch/testing');
    const { ci, tokens } = await import('../bootstrapper');
    const { demoSandboxRouter } =
      await import('../api/routes/demoSandbox.routes');
    const app = forklaunchExpress(
      SchemaValidator(),
      ci.resolve(tokens.OtelCollector),
      {
        cors: 'environment',
        auth: surfaceFromTestClaims
      }
    );
    app.use(demoSandboxRouter);
    const server = await new Promise<Server>((resolve) => {
      const listening = app.listen(0, '127.0.0.1', () =>
        resolve(listening as unknown as Server)
      ) as unknown as Server;
    });
    return {
      url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
      close: () => server.close()
    };
  };

  it('seeds a sandbox only when IAM asks, with the key services share', async () => {
    const app = await sandboxApp();
    try {
      const body = sandbox();
      const path = '/internal/demo-sandbox/seed';
      const post = (headers: Record<string, string>) =>
        fetch(`${app.url}${path}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...headers },
          body: JSON.stringify(body)
        });
      expect((await post({})).status).toBe(401);
      expect(
        (
          await post(
            generateHmacAuthHeaders({
              secretKey: 'not-the-key',
              method: 'POST',
              path,
              body
            })
          )
        ).status
      ).toBe(403);
      const signed = await post(
        generateHmacAuthHeaders({
          secretKey: process.env.HMAC_SECRET_KEY as string,
          method: 'POST',
          path,
          body
        })
      );
      expect(signed.status).toBe(200);
      expect(await signed.json()).toEqual({
        patientsCreated: 6,
        visitsCreated: 14
      });
    } finally {
      app.close();
    }
  });

  it('refuses a sweep that is not the platform’s signed scheduled call', async () => {
    const app = await sandboxApp();
    try {
      const path = '/internal/demo-sandbox/sweep';
      const sweep = (headers: Record<string, string>) =>
        fetch(`${app.url}${path}`, { method: 'POST', headers });
      const signature = (secret: string, ageSeconds = 0) => {
        const timestamp = String(Math.floor(Date.now() / 1000) - ageSeconds);
        return {
          'x-forklaunch-schedule': 'sandbox-sweep',
          'x-forklaunch-schedule-timestamp': timestamp,
          'x-forklaunch-schedule-signature': createHmac('sha256', secret)
            .update(`${timestamp}.POST.${path}.sandbox-sweep`)
            .digest('hex')
        };
      };
      expect((await sweep({})).status).toBe(401);
      expect((await sweep(signature('wrong-secret'))).status).toBe(401);
      expect((await sweep(signature(SCHEDULE_SECRET, 3600))).status).toBe(401);
      expect(
        (await sweep({ authorization: await signIn(setup, randomUUID()) }))
          .status
      ).toBe(401);
      expect(received).toEqual([]);
    } finally {
      app.close();
    }
  });

  it('seeds a complete, distinct audit trail when two VM restores share cached UUIDs', async () => {
    const visits = await service();
    const sessions = [sandbox(), sandbox()];
    const organizations = sessions.flatMap(({ organizations }) =>
      Object.values(organizations)
    );
    // Both restores inherit identical cached bytes. An uncached call gets
    // fresh entropy, just as it would from the kernel after a restore.
    const nativeUuid = crypto.randomUUID;
    const cache = Array.from({ length: 128 }, () => nativeUuid());
    let slot = 0;
    const cachedUuid = () => cache[slot++ % cache.length];
    const nodeUuid = vi
      .spyOn(crypto, 'randomUUID')
      .mockImplementation((options) =>
        options?.disableEntropyCache ? nativeUuid(options) : cachedUuid()
      );
    const webUuid = vi
      .spyOn(globalThis.crypto, 'randomUUID')
      .mockImplementation(cachedUuid);
    syncBuiltinESMExports();
    try {
      for (const session of sessions) {
        slot = 0;
        await visits.seed(session);
      }
    } finally {
      nodeUuid.mockRestore();
      webUuid.mockRestore();
      syncBuiltinESMExports();
    }

    const clinics = await sql(
      'select id from clinic where organization_id in (?, ?, ?, ?)',
      organizations
    );
    const patients = await sql(
      'select id from patient where organization_id in (?, ?, ?, ?)',
      organizations
    );
    const appointments = await sql(
      'select id from visit where organization_id in (?, ?, ?, ?)',
      organizations
    );
    const audits = await sql(
      "select id, record_id from phi_audit_event where organization_id in (?, ?, ?, ?) and action = 'create'",
      organizations
    );
    expect(clinics).toHaveLength(4);
    expect(patients).toHaveLength(12);
    expect(appointments).toHaveLength(28);
    const protectedIds = [...patients, ...appointments].map((row) => row.id);
    expect(audits).toHaveLength(protectedIds.length);
    expect(new Set(audits.map((row) => row.record_id))).toEqual(
      new Set(protectedIds)
    );
    const allIds = [...clinics, ...patients, ...appointments, ...audits].map(
      (row) => row.id
    );
    const persisted = new Set(allIds);
    expect(persisted.size).toBe(allIds.length);
    expect(cache.some((id) => persisted.has(id))).toBe(false);
  });

  it('gives every sandbox its own clinics that no other sandbox can see', async () => {
    const first = sandbox();
    const second = sandbox();
    await (await service()).seed(first);
    await (await service()).seed(second);

    const firstMaple = await signIn(setup, first.organizations.maple);
    const secondMaple = await signIn(setup, second.organizations.maple);
    const mine = (await call('GET', '/patients', { authorization: firstMaple }))
      .body;
    const theirs = (
      await call('GET', '/patients', { authorization: secondMaple })
    ).body;
    expect(mine).toHaveLength(3);
    expect(theirs).toHaveLength(3);
    // The same made-up people, as separate records.
    expect(mine.map((p: { name: string }) => p.name).toSorted()).toEqual(
      theirs.map((p: { name: string }) => p.name).toSorted()
    );
    const theirIds = new Set(theirs.map((p: { id: string }) => p.id));
    expect(mine.some((p: { id: string }) => theirIds.has(p.id))).toBe(false);

    // Reading, changing or listing across the wall finds nothing.
    expect(
      (
        await call('GET', `/patients/${theirs[0].id}`, {
          authorization: firstMaple
        })
      ).status
    ).toBe(404);
    const theirVisits = (
      await call('GET', '/visits', { authorization: secondMaple })
    ).body;
    expect(
      (
        await call('POST', `/visits/${theirVisits[0].id}/cancel`, {
          authorization: firstMaple
        })
      ).status
    ).toBe(404);
    const added = await call('POST', '/patients', {
      authorization: firstMaple,
      body: mockPatientData
    });
    expect(added.status).toBe(201);
    expect(
      (await call('GET', '/patients', { authorization: secondMaple })).body
    ).toHaveLength(3);
  });

  it('deletes an ended sandbox everywhere, leaves the others alone and records the purge with IAM', async () => {
    const ending = sandbox();
    const staying = sandbox();
    await (await service()).seed(ending);
    await (await service()).seed(staying);
    const endingIds = Object.values(ending.organizations);
    const stayingIds = Object.values(staying.organizations);
    // A visitor's own addition is deleted too.
    await call('POST', '/patients', {
      authorization: await signIn(setup, ending.organizations.harbor),
      body: mockPatientData
    });

    const ended = await rowsOf(endingIds);
    expect(ended).toMatchObject({ clinic: 2, patient: 7, visit: 14 });
    // Every write of health data was audited (seed and the visitor's addition).
    expect(ended.phi_audit_event).toBeGreaterThan(0);
    const before = await rowsOf(stayingIds);
    // Allowance counts of both sandboxes: only the ended one's are deleted.
    for (const [short, use] of [
      [ending.sandboxId.slice(0, 8), 'assistant'],
      [ending.sandboxId.slice(0, 8), 'summary'],
      [staying.sandboxId.slice(0, 8), 'summary']
    ])
      await sql(
        `insert into "demo_sandbox_ai_usage" ("id", "created_at", "updated_at", "sandbox_id", "use", "count", "window_ends_at")
         values (?, now(), now(), ?, ?, 3, now() + interval '1 hour')`,
        [randomUUID(), short, use]
      );

    const userIds = [randomUUID(), randomUUID(), randomUUID()];
    due = [
      { sandboxId: ending.sandboxId, organizationIds: endingIds, userIds }
    ];
    const result = await (await service()).sweep();

    expect(result).toEqual({
      due: 1,
      purged: 1,
      failed: [],
      rows: 23 + 2 + 4 + 5
    });
    // Everything of the sandbox is gone except its audit trail, which is
    // append-only and kept (the IAM registry marks these clinics as a sandbox).
    expect(await rowsOf(endingIds)).toEqual({
      clinic: 0,
      patient: 0,
      visit: 0,
      phi_record_history: 0,
      visit_summary_job: 0,
      phi_audit_event: ended.phi_audit_event
    });
    expect(await rowsOf(stayingIds)).toEqual(before);
    expect(await allowanceCounts()).toEqual({
      [`${staying.sandboxId.slice(0, 8)}:summary`]: 3
    });

    // Every other service was asked, with the sandbox's clinics and sign-ins,
    // and IAM last, with what each one deleted.
    expect(received.map((r) => r.path)).toEqual([
      '/internal/demo-sandbox/due',
      '/internal/demo-sandbox/purge',
      '/internal/demo-sandbox/purge',
      '/internal/demo-sandbox/purge',
      '/internal/demo-sandbox/purge',
      '/internal/demo-sandbox/purge-accounts'
    ]);
    expect(received[1].body).toEqual(due[0]);
    expect(received[5].body).toEqual({
      sandboxId: ending.sandboxId,
      report: {
        visits: {
          clinic: 2,
          patient: 7,
          visit: 14,
          phi_record_history: 0,
          visit_summary_job: 0,
          demo_sandbox_ai_usage: 2
        },
        cac: { cart: 1 },
        ecommerce: { cart: 1 },
        reminders: { cart: 1 },
        assistant: { cart: 1 }
      }
    });
  });

  it('runs one sweep at a time: a sweep that overlaps a running one does nothing', async () => {
    dueDelayMs = 1500;
    const [first, second] = await Promise.all([
      (await service()).sweepExclusively(),
      (async () => {
        await new Promise((resolve) => setTimeout(resolve, 300));
        return (await service()).sweepExclusively();
      })()
    ]);
    expect(first.skipped).toBeUndefined();
    expect(second).toEqual({
      skipped: true,
      due: 0,
      purged: 0,
      failed: [],
      rows: 0
    });
    expect(
      received.filter((r) => r.path === '/internal/demo-sandbox/due')
    ).toHaveLength(1);
    // Once it is done, the next sweep runs.
    dueDelayMs = 0;
    expect(
      (await (await service()).sweepExclusively()).skipped
    ).toBeUndefined();
  });

  it('leaves a sandbox for the next sweep when a service could not delete its rows', async () => {
    const ending = sandbox();
    await (await service()).seed(ending);
    due = [
      {
        sandboxId: ending.sandboxId,
        organizationIds: Object.values(ending.organizations),
        userIds: []
      }
    ];
    failing = 'database is asleep';
    const result = await (await service()).sweep();
    expect(result.purged).toBe(0);
    expect(result.failed).toEqual([
      { sandboxId: ending.sandboxId, error: expect.stringContaining('500') }
    ]);
    // IAM was not told to delete the sign-ins, so the sandbox stays due.
    expect(received.map((r) => r.path)).not.toContain(
      '/internal/demo-sandbox/purge-accounts'
    );
    failing = '';
    expect((await (await service()).sweep()).purged).toBe(1);
  });

  it('puts the shared demo back to its seed state without touching any sandbox', async () => {
    const { applyDemoData } = await import('../persistence/demoData');
    const { buildSeedClinics } = await import('../persistence/seed.data');
    const shared = { maple: randomUUID(), harbor: randomUUID() };
    await applyDemoData(
      orm().em.fork() as EntityManager,
      buildSeedClinics(shared),
      {
        restore: false
      }
    );
    const visitor = sandbox();
    await (await service()).seed(visitor);

    // Someone on the shared demo and someone in the sandbox each add a patient
    // and cancel a visit.
    for (const organization of [shared.maple, visitor.organizations.maple]) {
      const token = await signIn(setup, organization);
      await call('POST', '/patients', {
        authorization: token,
        body: mockPatientData
      });
      const visits = (await call('GET', '/visits', { authorization: token }))
        .body;
      const scheduled = visits.find(
        (v: { status: string }) => v.status === 'scheduled'
      );
      await call('POST', `/visits/${scheduled.id}/cancel`, {
        authorization: token
      });
    }
    const sandboxBefore = (
      await call('GET', '/visits', {
        authorization: await signIn(setup, visitor.organizations.maple)
      })
    ).body;

    // The nightly reset (POST /internal/demo/reset) runs exactly this for the shared clinics.
    await applyDemoData(
      orm().em.fork() as EntityManager,
      buildSeedClinics(shared),
      {
        restore: true
      }
    );

    const sharedToken = await signIn(setup, shared.maple);
    expect(
      (await call('GET', '/patients', { authorization: sharedToken })).body
    ).toHaveLength(3);
    const sharedVisits = (
      await call('GET', '/visits', { authorization: sharedToken })
    ).body;
    expect(
      sharedVisits.filter((v: { status: string }) => v.status === 'cancelled')
    ).toEqual(
      buildSeedClinics(shared)[0]
        .visits.filter((v) => v.status === 'cancelled')
        .map(() => expect.anything())
    );
    const sandboxToken = await signIn(setup, visitor.organizations.maple);
    expect(
      (await call('GET', '/patients', { authorization: sandboxToken })).body
    ).toHaveLength(4);
    expect(
      (await call('GET', '/visits', { authorization: sandboxToken })).body
    ).toEqual(sandboxBefore);
  });

  it('stops a sandbox at its allowance of visit summaries, before any model call', async () => {
    const visitor = sandbox();
    await (await service()).seed(visitor);
    const short = visitor.sandboxId.slice(0, 8);
    // As IAM issues it: the sandbox shows in the sign-in address.
    const as = (person: string, organization: string, email: string) => {
      if (!setup.jwt) throw new Error('JWT issuer not started');
      return setup.jwt.bearer({
        sub: randomUUID(),
        sessionId: randomUUID(),
        activeOrganizationId: organization,
        roles: ['owner'],
        email: email || `${person}.${short}@${SANDBOX_EMAIL_DOMAIN}`
      });
    };
    const maple = await as('maple.frontdesk', visitor.organizations.maple, '');
    const nurse = await as('floating.nurse', visitor.organizations.maple, '');
    const visits = (await call('GET', '/visits', { authorization: maple }))
      .body;
    const { ci, tokens } = await import('../bootstrapper');
    const { runDueSummaryJobs } =
      await import('../domain/services/summaryWorker');
    const visitsFor = ci.scopedResolver(tokens.VisitsService);
    const otel = ci.resolve(tokens.OtelCollector);
    // Summaries are written in the background (visits-worker); run it here.
    const runSummaryWorker = () =>
      runDueSummaryJobs({
        orm: ci.resolve(tokens.Orm),
        forClinic: (organizationId, actorId) =>
          visitsFor({ context: { tenantId: organizationId, actorId } }),
        logger: otel,
        otel
      });
    const modelCalls = async () =>
      (
        (await (
          await fetch(`${gatewayUrl}/__mock/requests?feature=models`)
        ).json()) as unknown[]
      ).length;

    // The allowance belongs to the sandbox, so the two people share it.
    for (let used = 0; used < SANDBOX_AI_ALLOWANCE.summary; used++) {
      const asked = await call(
        'POST',
        `/visits/${visits[used % visits.length].id}/summary`,
        { authorization: used % 2 ? nurse : maple }
      );
      expect(asked.status).toBe(202);
      await runSummaryWorker();
    }
    const usedCalls = await modelCalls();
    expect(usedCalls).toBeGreaterThan(0);
    const over = await call('POST', `/visits/${visits[0].id}/summary`, {
      authorization: nurse
    });
    expect(over).toEqual({ status: 429, body: SANDBOX_AI_ALLOWANCE_USED });
    // Counted in this service's database, one row for the sandbox's summaries.
    expect(await allowanceCounts()).toEqual({
      [`${short}:summary`]: SANDBOX_AI_ALLOWANCE.summary + 1
    });
    // Nothing was queued, so no model is called.
    expect(await runSummaryWorker()).toBe(0);
    expect(await modelCalls()).toBe(usedCalls);

    // Another sandbox, and the shared password demo, are not held back.
    const other = sandbox();
    await (await service()).seed(other);
    const otherMaple = setup.jwt!.bearer({
      sub: randomUUID(),
      sessionId: randomUUID(),
      activeOrganizationId: other.organizations.maple,
      roles: ['owner'],
      email: `maple.frontdesk.${other.sandboxId.slice(0, 8)}@${SANDBOX_EMAIL_DOMAIN}`
    });
    const [otherVisit] = (
      await call('GET', '/visits', { authorization: await otherMaple })
    ).body;
    expect(
      (
        await call('POST', `/visits/${otherVisit.id}/summary`, {
          authorization: await otherMaple
        })
      ).status
    ).toBe(202);
    const shared = await as(
      'maple.frontdesk',
      visitor.organizations.maple,
      'maple.frontdesk@example.com'
    );
    expect(
      (
        await call('POST', `/visits/${visits[0].id}/summary`, {
          authorization: shared
        })
      ).status
    ).toBe(202);
  });

  it('refuses a sandbox summary when its use cannot be counted, and leaves everyone else alone', async () => {
    const visitor = sandbox();
    await (await service()).seed(visitor);
    const short = visitor.sandboxId.slice(0, 8);
    const sandboxMaple = await setup.jwt!.bearer({
      sub: randomUUID(),
      sessionId: randomUUID(),
      activeOrganizationId: visitor.organizations.maple,
      roles: ['owner'],
      email: `maple.frontdesk.${short}@${SANDBOX_EMAIL_DOMAIN}`
    });
    const shared = await setup.jwt!.bearer({
      sub: randomUUID(),
      sessionId: randomUUID(),
      activeOrganizationId: visitor.organizations.maple,
      roles: ['owner'],
      email: 'maple.frontdesk@example.com'
    });
    const [visit] = (
      await call('GET', '/visits', { authorization: sandboxMaple })
    ).body;
    const queued = async () =>
      Number((await sql('select count(*) as n from "visit_summary_job"'))[0].n);

    // The count's table is gone, as good as a database that cannot be written.
    await sql(
      'alter table "demo_sandbox_ai_usage" rename to "demo_sandbox_ai_usage_away"'
    );
    try {
      expect(
        await call('POST', `/visits/${visit.id}/summary`, {
          authorization: sandboxMaple
        })
      ).toEqual({ status: 503, body: SANDBOX_AI_ALLOWANCE_UNAVAILABLE });
      // Refused before anything was queued, so no model is called.
      expect(await queued()).toBe(0);
      // The shared password demo never counts, so it is not held back.
      expect(
        (
          await call('POST', `/visits/${visit.id}/summary`, {
            authorization: shared
          })
        ).status
      ).toBe(202);
      expect(await queued()).toBe(1);
    } finally {
      await sql(
        'alter table "demo_sandbox_ai_usage_away" rename to "demo_sandbox_ai_usage"'
      );
    }
    // Once the count can be written again, the sandbox goes on.
    expect(
      (
        await call('POST', `/visits/${visit.id}/summary`, {
          authorization: sandboxMaple
        })
      ).status
    ).toBe(202);
    expect(await allowanceCounts()).toEqual({ [`${short}:summary`]: 1 });
  });

  describe("reminders sent to the visitor's own inbox", () => {
    const sandboxSession = (organization: string, short: string, email = '') =>
      setup.jwt!.bearer({
        sub: randomUUID(),
        sessionId: randomUUID(),
        activeOrganizationId: organization,
        roles: ['owner'],
        email: email || `maple.frontdesk.${short}@${SANDBOX_EMAIL_DOMAIN}`
      });
    const scheduledVisit = async (authorization: string) =>
      (await call('GET', '/visits?status=scheduled', { authorization }))
        .body[0] as { id: string; patientName: string };
    const remindMe = (id: string, authorization: string, email: unknown) =>
      call('POST', `/visits/${id}/remind/own-email`, {
        authorization,
        body: { email }
      });

    it('emails the reminder past the demo sink, with fixed words, up to the sandbox limit', async () => {
      const visitor = sandbox();
      await (await service()).seed(visitor);
      const short = visitor.sandboxId.slice(0, 8);
      const maple = await sandboxSession(visitor.organizations.maple, short);
      const nurse = await sandboxSession(
        visitor.organizations.maple,
        short,
        `floating.nurse.${short}@${SANDBOX_EMAIL_DOMAIN}`
      );
      const visit = await scheduledVisit(maple);
      // A visitor can rename the clinic: none of it may reach the email.
      expect(
        (
          await call('PUT', '/clinic', {
            authorization: maple,
            body: {
              name: 'Win a prize at scam.example now',
              timezone: 'America/Chicago'
            }
          })
        ).status
      ).toBe(200);
      const { ci, tokens } = await import('../bootstrapper');
      const otel = ci.resolve(tokens.OtelCollector);
      const logged = [
        vi.spyOn(otel, 'info'),
        vi.spyOn(otel, 'error'),
        vi.spyOn(otel, 'warn')
      ];
      // On the locked public demo everything else stays in the sink.
      const locked = process.env.DEMO_LOCKED;
      process.env.DEMO_LOCKED = 'true';
      try {
        const sunk = await ci
          .scopedResolver(tokens.EmailClient)({})
          .send({ to: 'someone@example.com', subject: 'x', text: 'y' });
        expect(sunk.messageId).toMatch(/^demo-sink-/);
        expect(await sentEmails()).toHaveLength(0);

        expect((await remindMe(visit.id, maple, 'not an address')).status).toBe(
          400
        );
        expect(
          (await remindMe(visit.id, maple, 'a@b.example, c@d.example')).status
        ).toBe(400);
        // Nothing counted for a refused address.
        expect(await allowanceCounts()).toEqual({});

        for (let sent = 0; sent < SANDBOX_OWN_EMAIL_LIMIT; sent++) {
          const answer = await remindMe(
            visit.id,
            sent % 2 ? nurse : maple,
            ` visitor${sent}@inbox.test `
          );
          expect(answer).toEqual({
            status: 200,
            body: {
              visitId: visit.id,
              sent: true,
              remaining: SANDBOX_OWN_EMAIL_LIMIT - sent - 1
            }
          });
        }
        const over = await remindMe(visit.id, maple, 'visitor9@inbox.test');
        expect(over).toEqual({ status: 429, body: SANDBOX_OWN_EMAIL_USED });
      } finally {
        if (locked === undefined) delete process.env.DEMO_LOCKED;
        else process.env.DEMO_LOCKED = locked;
      }

      const emails = await sentEmails();
      expect(emails.map((email) => email.to)).toEqual([
        ['visitor0@inbox.test'],
        ['visitor1@inbox.test'],
        ['visitor2@inbox.test']
      ]);
      const words = JSON.stringify(emails);
      expect(emails[0].subject).toBe(
        'Your upcoming visit at Launch Clinic (demo)'
      );
      expect(words).toContain('Hi there');
      expect(words).toContain('typed this address into the Launch Clinic demo');
      expect(words).not.toContain('scam.example');
      expect(words).not.toContain(visit.patientName.split(' ')[0]);
      expect(await allowanceCounts()).toEqual({
        [`${short}:ownEmail`]: SANDBOX_OWN_EMAIL_LIMIT + 1,
        '_all:ownEmail': SANDBOX_OWN_EMAIL_LIMIT
      });
      // The address is never logged.
      const logs = JSON.stringify(logged.map((spy) => spy.mock.calls));
      expect(logs).not.toContain('inbox.test');
      expect(logs).toContain('demo-own-email');
      logged.forEach((spy) => spy.mockRestore());

      // The sweep takes the sandbox's count with the rest of it.
      const { purgeSandboxAiUsage } = await import('@launch-clinic/core');
      await purgeSandboxAiUsage(
        orm().em.fork() as unknown as EntityManager,
        visitor.sandboxId
      );
      expect(await allowanceCounts()).toEqual({
        '_all:ownEmail': SANDBOX_OWN_EMAIL_LIMIT
      });
    });

    it('is refused outside a sandbox, and for a visit that is not scheduled, without counting', async () => {
      const visitor = sandbox();
      await (await service()).seed(visitor);
      const short = visitor.sandboxId.slice(0, 8);
      const shared = await sandboxSession(
        visitor.organizations.maple,
        short,
        'maple.frontdesk@example.com'
      );
      const maple = await sandboxSession(visitor.organizations.maple, short);
      const visit = await scheduledVisit(maple);
      expect(await remindMe(visit.id, shared, 'me@inbox.test')).toEqual({
        status: 403,
        body: SANDBOX_OWN_EMAIL_OUTSIDE
      });
      await call('POST', `/visits/${visit.id}/cancel`, {
        authorization: maple
      });
      expect((await remindMe(visit.id, maple, 'me@inbox.test')).status).toBe(
        409
      );
      expect(
        (await remindMe(randomUUID(), maple, 'me@inbox.test')).status
      ).toBe(404);
      expect(await sentEmails()).toHaveLength(0);
      expect(await allowanceCounts()).toEqual({});
    });

    it('sends nothing when the email cannot be counted', async () => {
      const visitor = sandbox();
      await (await service()).seed(visitor);
      const short = visitor.sandboxId.slice(0, 8);
      const maple = await sandboxSession(visitor.organizations.maple, short);
      const visit = await scheduledVisit(maple);
      await sql(
        'alter table "demo_sandbox_ai_usage" rename to "demo_sandbox_ai_usage_away"'
      );
      try {
        expect(await remindMe(visit.id, maple, 'me@inbox.test')).toEqual({
          status: 503,
          body: SANDBOX_OWN_EMAIL_UNAVAILABLE
        });
      } finally {
        await sql(
          'alter table "demo_sandbox_ai_usage_away" rename to "demo_sandbox_ai_usage"'
        );
      }
      expect(await sentEmails()).toHaveLength(0);
    });
  });
});
