import { AsyncLocalStorage } from 'node:async_hooks';
import { freshUuid } from '../../persistence/freshUuid';
import { getEntityComplianceFields } from '@forklaunch/core/persistence';
import {
  ChangeSetType,
  type EventSubscriber,
  type FlushEventArgs
} from '@mikro-orm/core';
import { PhiAuditEvent } from '../../persistence/entities/phiAuditEvent.entity';

/** Entities whose rows are the audit trail itself, never audited again. */
const AUDIT_ENTITIES = new Set(['PhiAuditEvent', 'PhiRecordHistory']);

const actorStorage = new AsyncLocalStorage<string>();

/** Runs `fn` with `actorId` as the actor of every PHI write it flushes. */
export function withAuditActor<T>(actorId: string, fn: () => T): T {
  return actorStorage.run(actorId, fn);
}

/** The service's own actor when no request or job named one. */
export const SYSTEM_ACTOR = 'service:visits';

const ACTIONS: Partial<Record<ChangeSetType, 'create' | 'update' | 'delete'>> = {
  [ChangeSetType.CREATE]: 'create',
  [ChangeSetType.UPDATE]: 'update',
  [ChangeSetType.DELETE]: 'delete'
};

/** Whether an entity holds personal or health data (any pii/phi/pci field). */
export function holdsProtectedData(entityName: string): boolean {
  const fields = getEntityComplianceFields(entityName);
  if (!fields) return false;
  for (const level of fields.values()) if (level !== 'none') return true;
  return false;
}

/**
 * Every create, update and delete of a record holding personal or health data
 * is written to the audit trail by the same flush that makes it. Services add
 * their own audit rows with the actor and the replaced values; this adds a
 * row for any write a service did not, so no write is ever missed.
 */
export class PhiAuditSubscriber implements EventSubscriber {
  onFlush(args: FlushEventArgs): void {
    const changeSets = args.uow.getChangeSets();
    const audited = new Set<string>();
    for (const changeSet of changeSets) {
      if (
        changeSet.meta.className === 'PhiAuditEvent' &&
        changeSet.type === ChangeSetType.CREATE
      ) {
        const event = changeSet.entity as unknown as {
          entityType: string;
          recordId: string;
          action: string;
        };
        audited.add(`${event.entityType}:${event.recordId}:${event.action}`);
      }
    }
    for (const changeSet of changeSets) {
      const entityType = changeSet.meta.className;
      const action = ACTIONS[changeSet.type];
      if (!action || entityType === 'PhiAuditEvent') continue;
      // History rows are written with their own audit event; removing one
      // (retention, erasure) is audited like any delete, and the database
      // refuses the delete unless that audit row is in the same transaction.
      if (AUDIT_ENTITIES.has(entityType) && action !== 'delete') continue;
      if (!holdsProtectedData(entityType)) continue;
      const entity = changeSet.entity as unknown as {
        id?: string;
        organizationId?: string;
      };
      if (!entity.id || !entity.organizationId) continue;
      if (audited.has(`${entityType}:${entity.id}:${action}`)) continue;
      audited.add(`${entityType}:${entity.id}:${action}`);
      const event = args.em.create(PhiAuditEvent, {
        id: freshUuid(),
        organizationId: entity.organizationId,
        actorId: actorStorage.getStore() ?? SYSTEM_ACTOR,
        action,
        entityType,
        recordId: entity.id,
        recipient: null,
        occurredAt: new Date(),
        changedFields:
          action === 'update' && changeSet.payload
            ? Object.keys(changeSet.payload)
            : null,
        previousValuesDigest: null
      });
      args.uow.computeChangeSet(event);
    }
  }
}
