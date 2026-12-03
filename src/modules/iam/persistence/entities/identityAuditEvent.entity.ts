import { defineComplianceEntity, fp } from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';

// One create, change or delete of an IAM record that holds personal or
// credential data (a user, session, account, two-factor secret, invitation):
// who acted, what, which record, when, and which fields a change touched.
// It holds ids only, no personal data. The database refuses to change or
// delete these rows.
export const IdentityAuditEvent = defineComplianceEntity({
  name: 'IdentityAuditEvent',
  indexes: [
    { properties: ['entityType', 'recordId', 'occurredAt'] },
    { properties: ['occurredAt'] }
  ],
  triggers: [
    {
      name: 'append_only',
      timing: 'before',
      events: ['update', 'delete'],
      forEach: 'row',
      body: `raise exception 'identity_audit_event rows cannot be changed or deleted';`
    }
  ],
  properties: {
    ...sqlBaseProperties,
    // The signed-in user, or the service or flow that acted.
    actorId: fp.string().index().compliance('none'),
    action: fp.string().compliance('none'),
    entityType: fp.string().compliance('none'),
    recordId: fp.string().compliance('none'),
    occurredAt: fp.datetime().compliance('none'),
    changedFields: fp.json<string[]>().nullable().compliance('none')
  }
});

export type IdentityAuditEvent = InferEntity<typeof IdentityAuditEvent>;
