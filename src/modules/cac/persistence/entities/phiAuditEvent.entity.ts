import { defineComplianceEntity, fp } from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';

// One read or change of a patient's coding record (patient, encounter, its
// diagnoses and charges, the claim and its denials): who, what, which record,
// when, and for a change which fields it touched. The values a change replaced
// are kept in PhiRecordHistory (erasable), and this row keeps only their keyed
// digest. The database refuses every update, delete and truncate.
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
    // A statement-level trigger also refuses TRUNCATE; it lives only in
    // Migration20261201201136 because MikroORM cannot read statement
    // triggers back when it compares the schema.
  ],
  properties: {
    ...sqlBaseProperties,
    organizationId: fp.uuid().index().compliance('none'),
    // The signed-in user (IAM user id), or the service that acted.
    actorId: fp.string().index().compliance('none'),
    action: fp.string().compliance('none'),
    entityType: fp.string().compliance('none'),
    recordId: fp.string().compliance('none'),
    occurredAt: fp.datetime().compliance('none'),
    changedFields: fp.json<string[]>().nullable().compliance('none'),
    // Written by releases before PhiRecordHistory (rows from then keep it, as
    // recorded); never written now.
    previousValues: fp
      .json<Record<string, unknown>>()
      .nullable()
      .compliance('phi'),
    // HMAC-SHA256 of the replaced values kept in PhiRecordHistory for this event.
    previousValuesDigest: fp.string().nullable().compliance('none')
  }
});

export type PhiAuditEvent = InferEntity<typeof PhiAuditEvent>;
