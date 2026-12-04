import { randomUUID } from 'node:crypto';
import type { EntityManager } from '@mikro-orm/core';
import { redactSensitiveText } from '@launch-clinic/monitoring';
import {
  PhiAuditEvent,
  PhiRecordHistory,
  Visit,
  VisitSummaryJob
} from '../../persistence/entities';

/** Rows deleted per statement. */
const ERASE_BATCH = 500;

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
 * Deletes rows of the record history and summary jobs, each delete first
 * recorded in the audit trail, all in the transaction `tx` is in: the
 * database refuses to delete a history row unless its audit event was
 * written earlier in the same transaction (the phi_record_history
 * append_only trigger).
 */
async function deleteAudited(
  tx: EntityManager,
  organizationId: string,
  actorId: string,
  rows: ReadonlyArray<readonly ['VisitSummaryJob' | 'PhiRecordHistory', string]>
): Promise<void> {
  for (let at = 0; at < rows.length; at += ERASE_BATCH) {
    const batch = rows.slice(at, at + ERASE_BATCH);
    for (const [entityType, recordId] of batch)
      tx.persist(
        tx.create(PhiAuditEvent, {
          id: randomUUID(),
          organizationId,
          actorId,
          action: 'delete',
          entityType,
          recordId,
          recipient: null,
          occurredAt: new Date(),
          changedFields: null,
          previousValuesDigest: null
        })
      );
    await tx.flush();
    const ids = (type: string) =>
      batch.filter(([entityType]) => entityType === type).map(([, id]) => id);
    const jobs = ids('VisitSummaryJob');
    const history = ids('PhiRecordHistory');
    if (jobs.length)
      await tx.nativeDelete(VisitSummaryJob, {
        organizationId,
        id: { $in: jobs }
      });
    if (history.length)
      await tx.nativeDelete(PhiRecordHistory, {
        organizationId,
        id: { $in: history }
      });
  }
}

/**
 * The copies of a patient's health data that live outside the patient and
 * visit rows: queued summary jobs for their visits and the version history of
 * their records (PhiRecordHistory). Each delete is recorded in the audit
 * trail, then made, in one transaction (see deleteAudited). Audit events
 * themselves are never touched: they hold only ids, actions and times, and
 * the erasure is recorded as one. `em` must be bound to the clinic.
 */
export async function eraseDerivedCopies(
  em: EntityManager,
  patientId: string,
  organizationId: string,
  actorId: string
): Promise<{ summaryJobs: number; historyRows: number }> {
  return em.transactional(async (tx) => {
    const visitIds = (
      await tx.find(
        Visit,
        { organizationId, patient: patientId },
        { fields: ['id'] }
      )
    ).map((visit) => visit.id);
    const jobs = visitIds.length
      ? await tx.find(
          VisitSummaryJob,
          { organizationId, visitId: { $in: visitIds } },
          { fields: ['id'] }
        )
      : [];
    const history = await tx.find(
      PhiRecordHistory,
      { organizationId, recordId: { $in: [patientId, ...visitIds] } },
      { fields: ['id'] }
    );
    await deleteAudited(tx, organizationId, actorId, [
      ...jobs.map((row) => ['VisitSummaryJob', row.id] as const),
      ...history.map((row) => ['PhiRecordHistory', row.id] as const)
    ]);
    return { summaryJobs: jobs.length, historyRows: history.length };
  });
}

/**
 * Deletes a clinic's whole record history (a demo sandbox's clinic being
 * purged), each delete recorded in the audit trail first, in one
 * transaction, exactly as an erasure does. `em` must be bound to the clinic.
 */
export async function eraseClinicHistory(
  em: EntityManager,
  organizationId: string,
  actorId: string
): Promise<number> {
  return em.transactional(async (tx) => {
    const history = await tx.find(
      PhiRecordHistory,
      { organizationId },
      { fields: ['id'] }
    );
    await deleteAudited(
      tx,
      organizationId,
      actorId,
      history.map((row) => ['PhiRecordHistory', row.id] as const)
    );
    return history.length;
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
