import { createHmac, randomUUID } from 'node:crypto';
import { getEnvVar } from '@forklaunch/common';
import type { EntityManager } from '@mikro-orm/core';
import { PhiAuditEvent } from '../persistence/entities/phiAuditEvent.entity';
import { PhiRecordHistory } from '../persistence/entities/phiRecordHistory.entity';

export type PhiAuditAction = 'read' | 'create' | 'update' | 'delete';

export type PhiAuditEntry = {
  organizationId: string;
  actorId: string;
  action: PhiAuditAction;
  entityType:
    'Patient' | 'Encounter' | 'Diagnosis' | 'Charge' | 'Claim' | 'Denial';
  recordId: string;
  changedFields?: string[];
  /** The values the change replaced; kept in PhiRecordHistory, not the audit row. */
  previousValues?: Record<string, unknown>;
  /** The patient the record belongs to, so subject erasure finds its history. */
  patientId?: string;
};

/** JSON with object keys sorted, so equal values always serialize the same. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (value && typeof value === 'object')
    return `{${Object.keys(value as Record<string, unknown>)
      .sort()
      .map(
        (key) =>
          `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`
      )
      .join(',')}}`;
  return JSON.stringify(value ?? null);
}

/** Keyed digest of replaced values; matches only the history row it was made from. */
export function previousValuesDigest(
  auditEventId: string,
  previousValues: Record<string, unknown>,
  key = getEnvVar('HMAC_SECRET_KEY') ?? ''
): string {
  return createHmac('sha256', key)
    .update(`${auditEventId}\n${canonical(previousValues)}`)
    .digest('hex');
}

/**
 * Adds an audit row to the entity manager's unit of work. It is written by
 * the same flush, in the same transaction, as the change it records, so a
 * change cannot be committed without its audit row.
 */
export function recordPhiAudit(em: EntityManager, entry: PhiAuditEntry): void {
  const id = randomUUID();
  const previous = entry.previousValues;
  em.persist(
    em.create(PhiAuditEvent, {
      id,
      organizationId: entry.organizationId,
      actorId: entry.actorId,
      action: entry.action,
      entityType: entry.entityType,
      recordId: entry.recordId,
      occurredAt: new Date(),
      changedFields: entry.changedFields ?? null,
      previousValuesDigest: previous ? previousValuesDigest(id, previous) : null
    })
  );
  if (previous) {
    em.persist(
      em.create(PhiRecordHistory, {
        organizationId: entry.organizationId,
        auditEventId: id,
        entityType: entry.entityType,
        recordId: entry.recordId,
        patientId: entry.patientId ?? null,
        previousValues: previous
      })
    );
  }
}

/** Records reads of several records and writes them in one flush. */
export async function recordPhiReads(
  em: EntityManager,
  base: Omit<PhiAuditEntry, 'action' | 'recordId'>,
  recordIds: string[]
): Promise<void> {
  if (recordIds.length === 0) return;
  for (const recordId of recordIds) {
    recordPhiAudit(em, { ...base, action: 'read', recordId });
  }
  await em.flush();
}
