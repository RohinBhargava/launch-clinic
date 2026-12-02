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
 * The copies of a patient's health data and identity that live outside the
 * patient and visit rows: queued summary jobs for their visits, the version
 * history of their records (PhiRecordHistory), and the links from audit
 * events to their records (PhiAuditLink). The audit events themselves name
 * no patient and are never changed.
 */
export async function eraseDerivedCopies(
  em: EntityManager,
  patientId: string,
  organizationId: string
): Promise<{ summaryJobs: number; historyRows: number; auditLinks: number }> {
  const connection = (em as unknown as Execute).getConnection();
  const visitIds = `select id::text from "visit" where patient_id = ? and organization_id = ?`;
  const jobs = await connection.execute<{ affectedRows?: number }>(
    `delete from "visit_summary_job" where organization_id = ? and visit_id in (${visitIds})`,
    [organizationId, patientId, organizationId]
  );
  const history = await connection.execute<{ affectedRows?: number }>(
    `delete from "phi_record_history"
      where organization_id = ?
        and (record_id = ? or record_id in (${visitIds}))`,
    [organizationId, patientId, patientId, organizationId]
  );
  const links = await connection.execute<{ affectedRows?: number }>(
    `delete from "phi_audit_link"
      where organization_id = ?
        and (record_id = ? or record_id in (${visitIds}))`,
    [organizationId, patientId, patientId, organizationId]
  );
  return {
    summaryJobs: jobs?.affectedRows ?? 0,
    historyRows: history?.affectedRows ?? 0,
    auditLinks: links?.affectedRows ?? 0
  };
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
    incompleteEntities: [...new Set(failures.map((failure) => failure.entityName))]
  };
}
