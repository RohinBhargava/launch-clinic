import {
  defineComplianceEntity,
  fp,
  RetentionDuration
} from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';

// One read or change of a patient's coding record (patient, encounter, its
// diagnoses and charges, the claim's denials): who, what,
// which record, when, and for a change the values it replaced. Rows are only
// ever inserted: the database refuses any update, any truncate, and any
// delete of a row younger than six years (HIPAA documentation retention), so
// only the retention run can remove a row, and only once it has expired.
export const PhiAuditEvent = defineComplianceEntity({
  name: 'PhiAuditEvent',
  retention: {
    duration: RetentionDuration.years(6),
    action: 'delete'
  },
  indexes: [{ properties: ['organizationId', 'recordId', 'occurredAt'] }],
  triggers: [
    {
      name: 'phi_audit_event_no_update',
      timing: 'before',
      events: ['update'],
      forEach: 'row',
      body: "raise exception 'phi_audit_event rows cannot be changed';"
    },
    {
      name: 'phi_audit_event_no_early_delete',
      timing: 'before',
      events: ['delete'],
      forEach: 'row',
      body: "if old.occurred_at > now() - interval '6 years' then raise exception 'phi_audit_event rows are kept for six years'; end if; return old;"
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
    // The protected values a change replaced, encrypted like the record.
    previousValues: fp
      .json<Record<string, unknown>>()
      .nullable()
      .compliance('phi')
  }
});

export type PhiAuditEvent = InferEntity<typeof PhiAuditEvent>;
