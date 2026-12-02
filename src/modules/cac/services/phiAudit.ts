import type { EntityManager } from '@mikro-orm/core';
import { PhiAuditEvent } from '../persistence/entities/phiAuditEvent.entity';

export type PhiAuditAction = 'read' | 'create' | 'update' | 'delete';

export type PhiAuditEntry = {
  organizationId: string;
  actorId: string;
  action: PhiAuditAction;
  entityType: 'Patient' | 'Encounter' | 'Diagnosis' | 'Charge' | 'Claim' | 'Denial';
  recordId: string;
  changedFields?: string[];
  previousValues?: Record<string, unknown>;
};

/**
 * Adds an audit row to the entity manager's unit of work. It is written by
 * the same flush, in the same transaction, as the change it records, so a
 * change cannot be committed without its audit row.
 */
export function recordPhiAudit(em: EntityManager, entry: PhiAuditEntry): void {
  em.persist(
    em.create(PhiAuditEvent, {
      organizationId: entry.organizationId,
      actorId: entry.actorId,
      action: entry.action,
      entityType: entry.entityType,
      recordId: entry.recordId,
      occurredAt: new Date(),
      changedFields: entry.changedFields ?? null,
      previousValues: entry.previousValues ?? null
    })
  );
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
