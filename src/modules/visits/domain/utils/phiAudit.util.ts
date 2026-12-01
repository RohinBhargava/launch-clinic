import type { EntityManager } from '@mikro-orm/core';
import { PhiAuditEvent } from '../../persistence/entities';

export type PhiAuditAction = 'read' | 'create' | 'update' | 'delete';

export type PhiAuditEntry = {
  organizationId: string;
  actorId: string;
  action: PhiAuditAction;
  entityType: 'Patient' | 'Visit';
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
