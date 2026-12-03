import { defineComplianceEntity, fp } from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';

// One create, change or delete of a shop record that holds personal or
// payment data (an order's shipping address): who, what, which record, when.
// The database refuses to change or delete these rows.
export const PersonalDataAuditEvent = defineComplianceEntity({
  name: 'PersonalDataAuditEvent',
  indexes: [{ properties: ['entityType', 'recordId', 'occurredAt'] }],
  triggers: [
    {
      name: 'append_only',
      timing: 'before',
      events: ['update', 'delete'],
      forEach: 'row',
      body: `raise exception 'personal_data_audit_event rows cannot be changed or deleted';`
    }
  ],
  properties: {
    ...sqlBaseProperties,
    // The signed-in user, or the service that acted.
    actorId: fp.string().index().compliance('none'),
    action: fp.string().compliance('none'),
    entityType: fp.string().compliance('none'),
    recordId: fp.string().compliance('none'),
    occurredAt: fp.datetime().compliance('none'),
    changedFields: fp.json<string[]>().nullable().compliance('none')
  }
});

export type PersonalDataAuditEvent = InferEntity<typeof PersonalDataAuditEvent>;
