import { defineComplianceEntity, fp } from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';

// One read or change of a patient's or visit's health record: who, what,
// which record and when. It holds no health data itself: the values a change
// replaced are kept in PhiRecordHistory, and this row keeps their keyed
// digest (HMAC-SHA256), so an altered history row no longer matches its audit event. The
// database refuses every update and delete.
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
    // The signed-in user (IAM user id), or the service that acted.
    actorId: fp.string().index().compliance('none'),
    action: fp.string().compliance('none'),
    entityType: fp.string().compliance('none'),
    recordId: fp.string().compliance('none'),
    occurredAt: fp.datetime().compliance('none'),
    changedFields: fp.json<string[]>().nullable().compliance('none'),
    // HMAC-SHA256 of the replaced values kept in PhiRecordHistory for this event.
    previousValuesDigest: fp.string().nullable().compliance('none')
  }
});

export type PhiAuditEvent = InferEntity<typeof PhiAuditEvent>;
