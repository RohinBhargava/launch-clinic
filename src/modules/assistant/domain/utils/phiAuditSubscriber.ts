import { randomUUID } from 'node:crypto';
import { getEntityComplianceFields } from '@forklaunch/core/persistence';
import {
  ChangeSetType,
  type EventSubscriber,
  type FlushEventArgs
} from '@mikro-orm/core';
import { PhiAuditEvent } from '../../persistence/entities/phiAuditEvent.entity';

/** The service's own actor when no request named one (retention, erasure). */
export const SYSTEM_ACTOR = 'service:assistant';

const ACTIONS: Partial<Record<ChangeSetType, 'create' | 'update' | 'delete'>> = {
  [ChangeSetType.CREATE]: 'create',
  [ChangeSetType.UPDATE]: 'update',
  [ChangeSetType.DELETE]: 'delete'
};

/** Whether an entity holds personal or health data (any pii/phi/pci field). */
function holdsProtectedData(entityName: string): boolean {
  const fields = getEntityComplianceFields(entityName);
  if (!fields) return false;
  for (const level of fields.values()) if (level !== 'none') return true;
  return false;
}

/**
 * Every create, update and delete of an assistant record holding personal or
 * health data, retention's deletes included, is written to the audit trail by
 * the same flush that makes it. A write the service already audited itself
 * (with the signed-in user as the actor) is not audited twice.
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
      if (!holdsProtectedData(entityType)) continue;
      const entity = changeSet.entity as unknown as {
        id?: string;
        organizationId?: string;
      };
      if (!entity.id || !entity.organizationId) continue;
      const key = `${entityType}:${entity.id}:${action}`;
      if (audited.has(key)) continue;
      audited.add(key);
      const event = args.em.create(PhiAuditEvent, {
        id: randomUUID(),
        organizationId: entity.organizationId,
        actorId: SYSTEM_ACTOR,
        action,
        entityType,
        recordId: entity.id,
        occurredAt: new Date()
      });
      args.uow.computeChangeSet(event);
    }
  }
}
