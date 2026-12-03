import {
  defineComplianceEntity,
  fp,
  RetentionDuration
} from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';

// One read or change of a patient's coding record (patient, encounter, its
// diagnoses and charges, the claim and its denials): who, what, which record,
// when, and for a change the values it replaced. The database refuses to
// delete or truncate the table or change what a row records. After six years
// (HIPAA documentation retention) only the copy of the replaced health values
// is cleared; who did what to which record, and when, is kept.
export const PhiAuditEvent = defineComplianceEntity({
  name: 'PhiAuditEvent',
  retention: {
    duration: RetentionDuration.years(6),
    action: 'anonymize'
  },
  indexes: [{ properties: ['organizationId', 'recordId', 'occurredAt'] }],
  triggers: [
    {
      name: 'append_only',
      timing: 'before',
      events: ['update', 'delete'],
      forEach: 'row',
      body: `if tg_op = 'DELETE' then
    raise exception 'phi_audit_event rows cannot be deleted';
  end if;
  if new.previous_values is null
    and new.retention_anonymized_at is not null
    and (new.id, new.created_at, new.organization_id, new.actor_id, new.action, new.entity_type, new.record_id, new.occurred_at, new.changed_fields::text)
      is not distinct from
      (old.id, old.created_at, old.organization_id, old.actor_id, old.action, old.entity_type, old.record_id, old.occurred_at, old.changed_fields::text)
  then
    return new;
  end if;
  raise exception 'phi_audit_event rows cannot be changed';`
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
