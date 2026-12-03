import { randomUUID } from 'node:crypto';
import type { EntityManager } from '@mikro-orm/core';
import { redactSensitiveText } from '@launch-clinic/monitoring';

type Execute = {
  getConnection: () => {
    execute: <T = unknown>(sql: string, params?: unknown[]) => Promise<T>;
  };
};

/** Whether `patientId` is a patient of `organizationId` (a plain, scoped query). */
export async function clinicPatientExists(
  em: EntityManager,
  patientId: string,
  organizationId: string
): Promise<boolean> {
  const rows = await (em as unknown as Execute)
    .getConnection()
    .execute<Array<{ id: string }>>(
      'select id from "patient" where id = ? and organization_id = ? limit 1',
      [patientId, organizationId]
    );
  return rows.length > 0;
}

/**
 * The copies of a patient's health data that live outside the patient and
 * visit rows: queued summary jobs for their visits and the version history of
 * their records (PhiRecordHistory). Each deleted row is recorded in the audit
 * trail as a delete, in the same transaction as the delete, so the copies
 * cannot go without a trace. Audit events themselves are never touched: they
 * hold only ids, actions and times, and the erasure is recorded as one.
 */
export async function eraseDerivedCopies(
  em: EntityManager,
  patientId: string,
  organizationId: string,
  actorId: string
): Promise<{ summaryJobs: number; historyRows: number }> {
  return em.transactional(async (tx) => {
    const run = <T>(sql: string, params: unknown[]) =>
      tx
        .getConnection()
        .execute<T>(sql, params, 'all', tx.getTransactionContext());
    const visitIds = `select id::text from "visit" where patient_id = ? and organization_id = ?`;
    const jobs = await run<Array<{ id: string }>>(
      `delete from "visit_summary_job" where organization_id = ? and visit_id in (${visitIds}) returning id::text`,
      [organizationId, patientId, organizationId]
    );
    const history = await run<Array<{ id: string }>>(
      `delete from "phi_record_history"
        where organization_id = ?
          and (record_id = ? or record_id in (${visitIds}))
        returning id::text`,
      [organizationId, patientId, patientId, organizationId]
    );
    const deleted = [
      ...jobs.map(
        (row: { id: string }) => ['VisitSummaryJob', row.id] as const
      ),
      ...history.map(
        (row: { id: string }) => ['PhiRecordHistory', row.id] as const
      )
    ];
    for (const [entityType, recordId] of deleted) {
      await run(
        `insert into "phi_audit_event" ("id", "created_at", "updated_at", "organization_id", "actor_id", "action", "entity_type", "record_id", "occurred_at")
         values (gen_random_uuid(), now(), now(), ?, ?, 'delete', ?, ?, now())`,
        [organizationId, actorId, entityType, recordId]
      );
    }
    return { summaryJobs: jobs.length, historyRows: history.length };
  });
}

type Failure = { entityName: string; tenantId?: string; reason: string };

/**
 * An incomplete erase or export: the details go to the log under a
 * reference id; the caller gets the reference and the affected entity types.
 */
export function reportIncomplete(
  logger: { error: (message: string, ...args: unknown[]) => void },
  operation: 'erase' | 'export',
  failures: ReadonlyArray<Failure>
) {
  const referenceId = randomUUID();
  logger.error(`Compliance ${operation} incomplete`, {
    referenceId,
    service: 'visits',
    failedEntities: failures.length,
    operation,
    failures: failures.map((failure) => ({
      entityName: failure.entityName,
      tenantId: failure.tenantId,
      reason: redactSensitiveText(failure.reason)
    }))
  });
  return {
    message: `The ${operation} is incomplete: some records could not be read. Quote the reference when reporting it.`,
    referenceId,
    incompleteEntities: [
      ...new Set(failures.map((failure) => failure.entityName))
    ]
  };
}
