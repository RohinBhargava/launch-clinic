import { randomUUID } from 'node:crypto';
import { OpenTelemetryCollector } from '@forklaunch/core/http';
import {
  postToPeer,
  purgeRows,
  SANDBOX_PURGE_PATH,
  type PurgeCounts
} from '@launch-clinic/core';
import { EntityManager } from '@mikro-orm/core';
import { Metrics } from '@launch-clinic/monitoring';
import { applyDemoData } from '../../persistence/demoData';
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
      clinic.patients.map((patient) => [patient.id, randomUUID()])
    );
    return {
      ...clinic,
      patients: clinic.patients.map((patient) => ({
        ...patient,
        id: ids.get(patient.id)!
      })),
      visits: clinic.visits.map((visit) => ({
        ...visit,
        id: randomUUID(),
        patientId: ids.get(visit.patientId) ?? visit.patientId
      }))
    };
  });
}

const sum = (counts: PurgeCounts) =>
  Object.values(counts).reduce((total, count) => total + count, 0);

export class DemoSandboxService {
  constructor(
    private readonly entityManager: EntityManager,
    private readonly openTelemetryCollector: OpenTelemetryCollector<Metrics>,
    private readonly peers: SandboxPeers
  ) {}

  seed = async (input: {
    sandboxId: string;
    organizations: { maple: string; harbor: string };
  }) => {
    const result = await applyDemoData(
      this.entityManager,
      sandboxClinics(input.organizations),
      { restore: false }
    );
    this.openTelemetryCollector.info('Demo sandbox seeded', {
      sandboxId: input.sandboxId,
      patients: result.patientsCreated,
      visits: result.visitsCreated
    });
    return {
      patientsCreated: result.patientsCreated,
      visitsCreated: result.visitsCreated
    };
  };

  /** This service's rows for some clinics. Each organization is bound as the tenant. */
  purgeLocal = (organizationIds: string[]) =>
    purgeRows(this.entityManager, [
      { property: 'organizationId', values: organizationIds, tenant: true }
    ]);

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
          visits: await this.purgeLocal(sandbox.organizationIds)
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
