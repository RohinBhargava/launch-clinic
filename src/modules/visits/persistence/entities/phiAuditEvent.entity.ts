import { defineComplianceEntity, fp } from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';

// One read or change of a patient's or visit's health record: who, what
// and when. It names no patient: the record it was about is in PhiAuditLink
// (deleted when the patient is erased), and this row keeps only recordRef, a
// keyed digest of its own id and that record (HMAC-SHA256), which shows a
// link was not altered but cannot be turned back into the record. The
// values a change replaced are kept in PhiRecordHistory, and this row keeps
// their keyed digest. The database refuses every update and delete.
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
    // Written by releases before PhiAuditLink; new rows leave it empty.
    recordId: fp.string().nullable().compliance('none'),
    // HMAC-SHA256 of this event's id and the record it was about.
    recordRef: fp.string().nullable().compliance('none'),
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
