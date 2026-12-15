import { defineComplianceEntity, fp } from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { visitsBaseProperties } from '../visitsBaseProperties';

// One access to a patient's or visit's health record: who (the acting user
// or service, by id), what (read, create, update, delete, disclose, erase),
// which record (entity type and its random id) and when. It holds no health
// data and nothing that names a person: the values a change replaced are kept
// in PhiRecordHistory (erasable), and this row keeps only their keyed digest.
// The database refuses every update and delete, erasure and retention
// included.
export const PhiAuditEvent = defineComplianceEntity({
  name: 'PhiAuditEvent',
  indexes: [
    { properties: ['organizationId', 'occurredAt'] },
    { properties: ['organizationId', 'recordId', 'occurredAt'] }
  ],
  triggers: [
    {
      name: 'append_only',
      timing: 'before',
      events: ['update', 'delete'],
      forEach: 'row',
      body: `raise exception 'phi_audit_event rows cannot be changed or deleted';`
    },
    {
      // An audit event recording the delete of a history row lets that one
      // row be deleted later in the same transaction (and nowhere else).
      name: 'marks_history_delete',
      timing: 'after',
      events: ['insert'],
      forEach: 'row',
      body: `if new.action = 'delete' and new.entity_type = 'PhiRecordHistory' then perform set_config('app.audited_history_deletes', coalesce(current_setting('app.audited_history_deletes', true), '') || ',' || new.record_id, true); end if; return new;`
    }
  ],
  properties: {
    ...visitsBaseProperties,
    organizationId: fp.string().index().compliance('none'),
    // The signed-in user (IAM user id), or the service that acted.
    actorId: fp.string().index().compliance('none'),
    action: fp.string().compliance('none'),
    // For a disclosure: who received the data (a recipient named in
    // src/modules/core/vendors.ts, or the service it was handed to).
    recipient: fp.string().nullable().compliance('none'),
    entityType: fp.string().compliance('none'),
    recordId: fp.string().compliance('none'),
    occurredAt: fp.datetime().compliance('none'),
    changedFields: fp.json<string[]>().nullable().compliance('none'),
    // HMAC-SHA256 of the replaced values kept in PhiRecordHistory for this event.
    previousValuesDigest: fp.string().nullable().compliance('none')
  }
});

export type PhiAuditEvent = InferEntity<typeof PhiAuditEvent>;
