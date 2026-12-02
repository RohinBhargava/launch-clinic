import { defineComplianceEntity, fp } from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';

// One access to a patient's or visit's health record: who (the acting user
// or service, by id), what (read, create, update, delete, disclose, erase),
// which record (entity type and its random id) and when. It holds no health
// data and nothing that names a person: the values a change replaced are kept
// in PhiRecordHistory (erasable), and this row keeps only their keyed digest.
// The database refuses every update and delete, erasure included.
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
    }
  ],
  properties: {
    ...sqlBaseProperties,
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
    // Written by releases before PhiRecordHistory; emptied on migration and
    // never written now. Dropped by a later release.
    previousValues: fp.json<Record<string, unknown>>().nullable().compliance('phi'),
    // HMAC-SHA256 of the replaced values kept in PhiRecordHistory for this event.
    previousValuesDigest: fp.string().nullable().compliance('none')
  }
});

export type PhiAuditEvent = InferEntity<typeof PhiAuditEvent>;
