import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { getEntityComplianceFields } from '@forklaunch/core/persistence';
import {
  ChangeSetType,
  type EventSubscriber,
  type FlushEventArgs
} from '@mikro-orm/core';
import { PersonalDataAuditEvent } from '../../persistence/entities/personalDataAuditEvent.entity';

const actorStorage = new AsyncLocalStorage<string>();

/** Runs `fn` with `actorId` as the actor of every audited write it flushes. */
export function withAuditActor<T>(actorId: string | undefined, fn: () => T): T {
  return actorId ? actorStorage.run(actorId, fn) : fn();
}

/** The service's own actor when no request or job named one. */
export const SYSTEM_ACTOR = 'service:ecommerce';

const ACTIONS: Partial<Record<ChangeSetType, 'create' | 'update' | 'delete'>> = {
  [ChangeSetType.CREATE]: 'create',
  [ChangeSetType.UPDATE]: 'update',
  [ChangeSetType.DELETE]: 'delete'
};

/** Whether an entity holds personal, health or payment data. */
export function holdsProtectedData(entityName: string): boolean {
  const fields = getEntityComplianceFields(entityName);
  if (!fields) return false;
  for (const level of fields.values()) if (level !== 'none') return true;
  return false;
}

/**
 * Every create, update and delete of a record holding personal or payment
 * data is written to the audit trail by the same flush (same transaction)
 * that makes it, so such a write cannot be committed without its audit row.
 */
export class PersonalDataAuditSubscriber implements EventSubscriber {
  onFlush(args: FlushEventArgs): void {
    for (const changeSet of args.uow.getChangeSets()) {
      const entityType = changeSet.meta.className;
      const action = ACTIONS[changeSet.type];
      if (!action || entityType === 'PersonalDataAuditEvent') continue;
      if (!holdsProtectedData(entityType)) continue;
      const entity = changeSet.entity as unknown as { id?: string };
      if (!entity.id) continue;
      const event = args.em.create(PersonalDataAuditEvent, {
        id: randomUUID(),
        actorId: actorStorage.getStore() ?? SYSTEM_ACTOR,
        action,
        entityType,
        recordId: entity.id,
        occurredAt: new Date(),
        changedFields:
          action === 'update' && changeSet.payload
            ? Object.keys(changeSet.payload)
            : null
      });
      args.uow.computeChangeSet(event);
    }
  }
}
