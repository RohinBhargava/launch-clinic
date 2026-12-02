import { randomUUID } from 'node:crypto';
import { wrapEmWithTenantContext } from '@forklaunch/core/persistence';
import type { EntityManager } from '@mikro-orm/postgresql';
import {
  cleanupTestDatabase,
  setupTestDatabase,
  TEST_ORGANIZATION_ID,
  TestSetupResult
} from './test-utils';

// MRNs, diagnosis and procedure codes and denial text are being moved to
// encrypted columns by expand/contract (Migration20261201184903/184904 and
// 193316). Until the contract step, the release before this one (which reads
// and writes the plaintext columns) may still run against the same database.
describe('expand/contract: the previous coding release keeps working', () => {
  let setup: TestSetupResult;
  const sql = (text: string, params: unknown[] = []) =>
    setup.orm!.em.getConnection().execute(text, params) as Promise<
      Array<Record<string, unknown>>
    >;
  const service = async () => {
    const { EncounterIntakeService } =
      await import('../../services/encounterIntake.service');
    const em = wrapEmWithTenantContext(
      setup.orm!.em.fork(),
      TEST_ORGANIZATION_ID
    ) as unknown as EntityManager;
    const otel = { info() {}, warn() {}, error() {}, debug() {} };
    return new EncounterIntakeService(em, otel as never);
  };

  beforeAll(async () => {
    setup = await setupTestDatabase();
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  it('what this release records, the previous release reads as plaintext', async () => {
    const mrn = `MRN-NEW-${randomUUID().slice(0, 8)}`;
    await (
      await service()
    ).recordEncounter(
      TEST_ORGANIZATION_ID,
      '22222222-2222-2222-2222-222222222222',
      randomUUID(),
      {
        patientReference: mrn,
        visitDate: new Date('2026-11-30T15:00:00Z'),
        diagnosisCodes: ['J06.9'],
        charges: [{ procedureCode: '99213', units: 1 }]
      }
    );
    // The previous release's own lookups.
    const [patient] = await sql(
      `select "id", "mrn_sealed" from "patient" where "organization_id" = ? and "mrn" = ?`,
      [TEST_ORGANIZATION_ID, mrn]
    );
    expect(patient).toBeDefined();
    expect(String(patient.mrn_sealed)).not.toContain(mrn);
    const [encounter] = await sql(
      `select "id", "visit_date" from "encounter" where "patient_id" = ?`,
      [patient.id]
    );
    expect(new Date(encounter.visit_date as string).toISOString()).toBe(
      '2026-11-30T15:00:00.000Z'
    );
    const codes = await sql(
      `select d."icd10_code", c."procedure_code" from "diagnosis" d join "charge" c on c."encounter_id" = d."encounter_id" where d."encounter_id" = ?`,
      [encounter.id]
    );
    expect(codes).toEqual([{ icd10_code: 'J06.9', procedure_code: '99213' }]);
  });

  it('a patient the previous release recorded is found by this release, not duplicated, and its uniqueness still holds', async () => {
    const mrn = `MRN-OLD-${randomUUID().slice(0, 8)}`;
    const patientId = randomUUID();
    // Exactly the columns the previous release writes.
    await sql(
      `insert into "patient" ("id", "created_at", "updated_at", "organization_id", "mrn") values (?, now(), now(), ?, ?)`,
      [patientId, TEST_ORGANIZATION_ID, mrn]
    );
    await expect(
      sql(
        `insert into "patient" ("id", "created_at", "updated_at", "organization_id", "mrn") values (?, now(), now(), ?, ?)`,
        [randomUUID(), TEST_ORGANIZATION_ID, mrn]
      )
    ).rejects.toThrow(/patient_organization_id_mrn_unique/);

    await (
      await service()
    ).recordEncounter(
      TEST_ORGANIZATION_ID,
      '22222222-2222-2222-2222-222222222222',
      randomUUID(),
      {
        patientReference: mrn,
        visitDate: new Date('2026-12-01T09:00:00Z'),
        diagnosisCodes: ['J06.9'],
        charges: [{ procedureCode: '99213', units: 1 }]
      }
    );
    const patients = await sql(
      `select "id", "mrn" from "patient" where "organization_id" = ? and "mrn" = ?`,
      [TEST_ORGANIZATION_ID, mrn]
    );
    expect(patients).toEqual([{ id: patientId, mrn }]);
  });
});
