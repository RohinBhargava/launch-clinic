import { freshUuid } from '../../persistence/freshUuid';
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
 * Deletes every row of `entity` matching `where`, a bounded batch at a time,
 * each batch's deletes first recorded in the audit trail, all in the
 * transaction `tx` is in: the database refuses to delete a history row unless
 * its audit event was written earlier in the same transaction (the
 * phi_record_history append_only trigger). Returns how many rows the
 * database deleted.
 */
async function deleteAudited(
  tx: EntityManager,
  organizationId: string,
  actorId: string,
  entity: typeof VisitSummaryJob | typeof PhiRecordHistory,
  where: Record<string, unknown>
): Promise<number> {
  const entityType =
    entity === VisitSummaryJob ? 'VisitSummaryJob' : 'PhiRecordHistory';
  let deleted = 0;
  for (;;) {
    const batch = (
      await tx.find(
        entity as typeof PhiRecordHistory,
        { ...where, organizationId } as never,
        { fields: ['id'], limit: ERASE_BATCH, orderBy: { id: 'ASC' } }
      )
    ).map((row) => row.id);
    if (batch.length === 0) return deleted;
    for (const recordId of batch)
      tx.persist(
        tx.create(PhiAuditEvent, {
          id: freshUuid(),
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
    deleted += await tx.nativeDelete(entity as typeof PhiRecordHistory, {
      organizationId,
      id: { $in: batch }
    } as never);
    tx.clear();
    if (batch.length < ERASE_BATCH) return deleted;
  }
}

/**
 * The copies of a patient's health data that live outside the patient and
 * visit rows: queued summary jobs for their visits and the version history of
 * their records (PhiRecordHistory). Each delete is recorded in the audit
 * trail, then made, in one transaction, in bounded batches (see
 * deleteAudited). Audit events themselves are never touched: they hold only
 * ids, actions and times, and the erasure is recorded as one. `em` must be
 * bound to the clinic.
 */
export async function eraseDerivedCopies(
  em: EntityManager,
  patientId: string,
  organizationId: string,
  actorId: string
): Promise<{ summaryJobs: number; historyRows: number }> {
  return em.transactional(async (tx) => {
    // One patient's visits (ids only).
    const visits = await tx.find(
      Visit,
      { organizationId, patient: patientId },
      { fields: ['id'] }
    );
    const ids = visits.map((visit) => visit.id);
    const summaryJobs = ids.length
      ? await deleteAudited(tx, organizationId, actorId, VisitSummaryJob, {
          visitId: { $in: ids }
        })
      : 0;
    const historyRows = await deleteAudited(
      tx,
      organizationId,
      actorId,
      PhiRecordHistory,
      { recordId: { $in: [patientId, ...ids] } }
    );
    return { summaryJobs, historyRows };
  });
}

/**
 * Deletes a clinic's whole record history (a demo sandbox's clinic being
 * purged), each delete recorded in the audit trail first, in one
 * transaction and bounded batches, exactly as an erasure does. `em` must be
 * bound to the clinic.
 */
export async function eraseClinicHistory(
  em: EntityManager,
  organizationId: string,
  actorId: string
): Promise<number> {
  return em.transactional((tx) =>
    deleteAudited(tx, organizationId, actorId, PhiRecordHistory, {})
  );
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
  const referenceId = freshUuid();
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
