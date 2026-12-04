import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { getEntityComplianceFields } from '@forklaunch/core/persistence';
import {
  ChangeSetType,
  type EventSubscriber,
  type FlushEventArgs
} from '@mikro-orm/core';
import { IdentityAuditEvent } from '../../persistence/entities/identityAuditEvent.entity';

const actorStorage = new AsyncLocalStorage<string>();

/** Runs `fn` with `actorId` as the actor of every audited write it flushes. */
export function withAuditActor<T>(actorId: string | undefined, fn: () => T): T {
  return actorId ? actorStorage.run(actorId, fn) : fn();
}

/** The service's own actor when no request or job named one. */
export const SYSTEM_ACTOR = 'service:iam';
/** A sign-in or sign-up: no one is signed in yet. */
export const ANONYMOUS_ACTOR = 'anonymous';

const ACTIONS: Partial<Record<ChangeSetType, 'create' | 'update' | 'delete'>> =
  {
    [ChangeSetType.CREATE]: 'create',
    [ChangeSetType.UPDATE]: 'update',
    [ChangeSetType.DELETE]: 'delete'
  };

/** Whether an entity holds personal, health or credential data. */
export function holdsProtectedData(entityName: string): boolean {
  const fields = getEntityComplianceFields(entityName);
  if (!fields) return false;
  for (const level of fields.values()) if (level !== 'none') return true;
  return false;
}

/**
 * Records that decide who may do what: memberships and their roles, custom
 * roles and their permissions, pending invitations (with the role they
 * grant) and team membership. They hold no personal data, but every grant,
 * change and revoke of access is audited, whichever path makes it (Better
 * Auth's organization endpoints, the demo seed, account closure).
 */
const ACCESS_CONTROL_ENTITIES = new Set([
  'Member',
  'OrganizationRole',
  'Invitation',
  'TeamMember'
]);

/** Whether every create, update and delete of an entity is audited. */
export function isAuditedEntity(entityName: string): boolean {
  return (
    ACCESS_CONTROL_ENTITIES.has(entityName) || holdsProtectedData(entityName)
  );
}

/**
 * Who acted. A signed-in user, or the service itself. During sign-up and
 * sign-in no one is signed in yet: the person doing it is the user the
 * record belongs to (the new user, or the user of the session, account or
 * two-factor secret), so they are named as the actor; "anonymous" remains
 * only when the record names no user.
 */
function actorFor(entityType: string, entity: unknown): string {
  const actor = actorStorage.getStore() ?? SYSTEM_ACTOR;
  if (actor !== ANONYMOUS_ACTOR) return actor;
  const record = entity as { id?: string; user?: { id?: string } | string };
  if (entityType === 'User' && record.id) return record.id;
  const user = typeof record.user === 'string' ? record.user : record.user?.id;
  return user ?? ANONYMOUS_ACTOR;
}

/**
 * Every create, update and delete of an IAM record holding personal or
 * credential data, including the ones Better Auth makes through this ORM, is
 * written to the audit trail by the same flush (same transaction) that makes
 * it, so such a write cannot be committed without its audit row.
 */
export class IdentityAuditSubscriber implements EventSubscriber {
  onFlush(args: FlushEventArgs): void {
    for (const changeSet of args.uow.getChangeSets()) {
      const entityType = changeSet.meta.className;
      const action = ACTIONS[changeSet.type];
      if (!action || entityType === 'IdentityAuditEvent') continue;
      if (!isAuditedEntity(entityType)) continue;
      const entity = changeSet.entity as unknown as { id?: string };
      if (!entity.id) continue;
      const event = args.em.create(IdentityAuditEvent, {
        id: randomUUID(),
        actorId: actorFor(entityType, changeSet.entity),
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
