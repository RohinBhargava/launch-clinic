import { defineComplianceEntity, fp } from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';

// One creation or read of an assistant message (health information): who,
// what, which record, when. It holds no message text. The database refuses to
// change or delete a row.
export const PhiAuditEvent = defineComplianceEntity({
  name: 'PhiAuditEvent',
  indexes: [{ properties: ['organizationId', 'recordId', 'occurredAt'] }],
  triggers: [
    {
      name: 'append_only',
      timing: 'before',
      events: ['update', 'delete'],
      forEach: 'row',
      body: `raise exception 'phi_audit_event rows cannot be changed or deleted';`
    }
  ],
  properties: {
    ...sqlBaseProperties,
    organizationId: fp.string().index().compliance('none'),
    // The signed-in user (IAM user id).
    actorId: fp.string().index().compliance('none'),
    action: fp.string().compliance('none'),
    entityType: fp.string().compliance('none'),
    recordId: fp.string().compliance('none'),
    occurredAt: fp.datetime().compliance('none')
  }
});

export type PhiAuditEvent = InferEntity<typeof PhiAuditEvent>;
