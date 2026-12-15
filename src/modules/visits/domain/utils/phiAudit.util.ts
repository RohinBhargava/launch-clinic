import { createHmac } from 'node:crypto';
import { freshUuid } from '../../persistence/freshUuid';
import { getEnvVar } from '@forklaunch/common';
import type { EntityManager } from '@mikro-orm/core';
import {
  PhiAuditEvent,
  PhiRecordHistory
} from '../../persistence/entities';

export type PhiAuditAction =
  | 'read'
  | 'create'
  | 'update'
  | 'delete'
  | 'disclose'
  | 'erase';

export type PhiAuditEntry = {
  organizationId: string;
  actorId: string;
  action: PhiAuditAction;
  entityType:
    | 'Patient'
    | 'Visit'
    | 'VisitSummaryJob'
    | 'PhiRecordHistory'
    | 'ErasureRequest';
  recordId: string;
  /** For a disclosure: who received the data. */
  recipient?: string;
  changedFields?: string[];
  previousValues?: Record<string, unknown>;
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
 * Adds an audit row (and, for a change, the history row with the values it
 * replaced) to the entity manager's unit of work. Both are written by the
 * same flush, in the same transaction, as the change they record, so a change
 * cannot be committed without them.
 */
export function recordPhiAudit(em: EntityManager, entry: PhiAuditEntry): void {
  const id = freshUuid();
  const previous = entry.previousValues;
  em.persist(
    em.create(PhiAuditEvent, {
      id,
      organizationId: entry.organizationId,
      actorId: entry.actorId,
      action: entry.action,
      entityType: entry.entityType,
      recipient: entry.recipient ?? null,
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
        previousValues: previous
      })
    );
  }
}
