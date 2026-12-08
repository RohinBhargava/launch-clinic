import { freshUuid } from '../../persistence/freshUuid';
import { OpenTelemetryCollector } from '@forklaunch/core/http';
import {
  postToPeer,
  purgeRows,
  purgeSandboxAiUsage,
  SANDBOX_SHARED_TENANT,
  SANDBOX_PURGE_PATH,
  type PurgeCounts
} from '@launch-clinic/core';
import { EntityManager } from '@mikro-orm/core';
import { Metrics, safeErrorFields, recordRef } from '@launch-clinic/monitoring';
import { applyDemoData } from '../../persistence/demoData';
import { eraseClinicHistory } from '../utils/subjectErasure.util';
import { SYSTEM_ACTOR } from '../utils/phiAuditSubscriber';
import { buildSeedClinics, type SeedClinic } from '../../persistence/seed.data';

// Public demo sandboxes, the visits half (IAM makes them; see
// iam/domain/services/demoSandbox.service.ts).
//
// - seed: writes the demo's sample patients and visits into a new sandbox's
//   two clinics, exactly as the shared demo has them but with ids of their
//   own (a record id is unique across every clinic).
// - sweep: the platform calls it every few minutes. It asks IAM which
//   sandboxes have ended, deletes their rows here and in every other service,
//   and then has IAM delete the sign-ins and clinics. A service that fails
//   leaves the sandbox for the next sweep; nothing is half-recorded.

export type SandboxPeer = 'cac' | 'ecommerce' | 'reminders' | 'assistant';

export interface SandboxPeers {
  iamUrl: string | undefined;
  urls: Record<SandboxPeer, string | undefined>;
  hmacSecretKey: string;
}

export interface SweepResult {
  /** True when another sweep was still running: this one did nothing. */
  skipped?: boolean;
  due: number;
  purged: number;
  failed: { sandboxId: string; error: string }[];
  rows: number;
}

/** The sample clinics with fresh record ids, so they can sit beside the shared demo's. */
export function sandboxClinics(organizations: {
  maple: string;
  harbor: string;
}): SeedClinic[] {
  return buildSeedClinics(organizations).map((clinic) => {
    const ids = new Map(
      clinic.patients.map((patient) => [patient.id, freshUuid()])
    );
    return {
      ...clinic,
      patients: clinic.patients.map((patient) => ({
        ...patient,
        id: ids.get(patient.id)!
      })),
      visits: clinic.visits.map((visit) => ({
        ...visit,
        id: freshUuid(),
        patientId: ids.get(visit.patientId) ?? visit.patientId
      }))
    };
  });
}

// One sweep at a time: held for the whole run (pg_try_advisory_xact_lock).
export const SANDBOX_SWEEP_LOCK_KEY = 7_401_220_002;
// No organization has this id. The lock's transaction is opened under it,
// so even the lock never runs on a manager that is bound to no tenant.
const SWEEP_LOCK_TENANT = '_demo-sandbox-sweep';

const sum = (counts: PurgeCounts) =>
  Object.values(counts).reduce((total, count) => total + count, 0);

export class DemoSandboxService {
  constructor(
    /** A manager bound to one clinic, from this service's DI factory. */
    private readonly entityManagerFor: (
      organizationId: string
    ) => EntityManager,
    private readonly openTelemetryCollector: OpenTelemetryCollector<Metrics>,
    private readonly peers: SandboxPeers
  ) {}

  seed = async (input: {
    sandboxId: string;
    organizations: { maple: string; harbor: string };
  }) => {
    const result = { patientsCreated: 0, visitsCreated: 0 };
    // Each clinic through a manager bound to that clinic.
    for (const clinic of sandboxClinics(input.organizations)) {
      const written = await applyDemoData(
        this.entityManagerFor(clinic.organizationId),
        [clinic],
        { restore: false }
      );
      result.patientsCreated += written.patientsCreated;
      result.visitsCreated += written.visitsCreated;
    }
    this.openTelemetryCollector.info('Demo sandbox seeded', {
      sandboxRef: recordRef(input.sandboxId),
      patients: result.patientsCreated,
      visits: result.visitsCreated
    });
    return {
      patientsCreated: result.patientsCreated,
      visitsCreated: result.visitsCreated
    };
  };

  /** This service's rows for some clinics. Each organization is bound as the tenant. */
  purgeLocal = async (organizationIds: string[]): Promise<PurgeCounts> => {
    // The record history refuses a delete without its audit event, so it is
    // deleted the way an erasure deletes it; the audit trail itself stays.
    let history = 0;
    for (const organizationId of organizationIds)
      history += await eraseClinicHistory(
        this.entityManagerFor(organizationId),
        organizationId,
        SYSTEM_ACTOR
      );
    const counts = await purgeRows({ forTenant: this.entityManagerFor }, [
      { property: 'organizationId', values: organizationIds, tenant: true }
    ]);
    return { ...counts, phi_record_history: history };
  };

  /**
   * The sweep, one at a time: a call that arrives while another sweep is
   * still running returns `skipped: true` and does nothing.
   */
  sweepExclusively = (): Promise<SweepResult> =>
    this.entityManagerFor(SWEEP_LOCK_TENANT).transactional(async (em) => {
      const [{ locked }] = (await (
        em as unknown as {
          execute: (
            sql: string,
            params: unknown[]
          ) => Promise<Array<{ locked: boolean }>>;
        }
      ).execute('select pg_try_advisory_xact_lock(?) as locked', [
        SANDBOX_SWEEP_LOCK_KEY
      ])) ?? [{ locked: false }];
      if (!locked) {
        this.openTelemetryCollector.info(
          'Demo sandbox sweep skipped: another sweep is still running'
        );
        return { skipped: true, due: 0, purged: 0, failed: [], rows: 0 };
      }
      return this.sweep();
    });

  sweep = async (): Promise<SweepResult> => {
    const { iamUrl, hmacSecretKey } = this.peers;
    if (!iamUrl) throw new Error('IAM_URL is not set.');
    const { sandboxes } = await postToPeer<{
      sandboxes: {
        sandboxId: string;
        organizationIds: string[];
        userIds: string[];
      }[];
    }>({
      service: 'iam',
      baseUrl: iamUrl,
      path: '/internal/demo-sandbox/due',
      body: {},
      hmacSecretKey
    });

    const result: SweepResult = {
      due: sandboxes.length,
      purged: 0,
      failed: [],
      rows: 0
    };
    for (const sandbox of sandboxes) {
      try {
        const report: Record<string, PurgeCounts> = {
          visits: {
            ...(await this.purgeLocal(sandbox.organizationIds)),
            // The sandbox's visit summary allowance count.
            ...(await purgeSandboxAiUsage(
              this.entityManagerFor(SANDBOX_SHARED_TENANT),
              sandbox.sandboxId
            ))
          }
        };
        for (const [service, url] of Object.entries(this.peers.urls)) {
          // A service this deployment does not have holds nothing to delete.
          if (!url) continue;
          const answer = await postToPeer<{ rows: PurgeCounts }>({
            service,
            baseUrl: url,
            path: SANDBOX_PURGE_PATH,
            body: sandbox,
            hmacSecretKey
          });
          report[service] = answer.rows;
        }
        const iam = await postToPeer<{ rows: PurgeCounts }>({
          service: 'iam',
          baseUrl: iamUrl,
          path: '/internal/demo-sandbox/purge-accounts',
          body: { sandboxId: sandbox.sandboxId, report },
          hmacSecretKey
        });
        report.iam = iam.rows;
        result.purged++;
        result.rows += Object.values(report).reduce(
          (total, counts) => total + sum(counts),
          0
        );
      } catch (error) {
        this.openTelemetryCollector.error(
          'A demo sandbox could not be purged',
          {
            operation: 'demo-sandbox.purge',
            sandboxId: sandbox.sandboxId,
            ...safeErrorFields(error)
          }
        );
        result.failed.push({
          sandboxId: sandbox.sandboxId,
          error: error instanceof Error ? error.message : String(error)
        });
      }
    }
    this.openTelemetryCollector.info('Demo sandbox sweep finished', {
      due: result.due,
      purged: result.purged,
      failed: result.failed.length,
      rows: result.rows
    });
    return result;
  };
}
