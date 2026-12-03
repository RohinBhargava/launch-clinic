import {
  defineComplianceEntity,
  fp,
  RetentionDuration
} from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';

// One access to a patient's or visit's health record: who (the acting user
// or service, by id), what (read, create, update, delete, disclose, erase),
// which record (entity type and its random id) and when. It holds no health
// data and nothing that names a person: the values a change replaced are kept
// in PhiRecordHistory (erasable), and this row keeps only their keyed digest.
// The database refuses every delete, erasure included, and every update but
// one: after six years (HIPAA documentation retention) retention marks the
// row anonymized and clears the legacy previous_values copy; who did what to
// which record, and when, is kept.
export const PhiAuditEvent = defineComplianceEntity({
  name: 'PhiAuditEvent',
  retention: {
    duration: RetentionDuration.years(6),
    action: 'anonymize'
  },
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
      body: `if tg_op = 'DELETE' then
    raise exception 'phi_audit_event rows cannot be deleted';
  end if;
  if new.previous_values is null
    and new.retention_anonymized_at is not null
    and old.retention_anonymized_at is null
    and (new.id, new.created_at, new.organization_id, new.actor_id, new.action, new.recipient, new.entity_type, new.record_id, new.occurred_at, new.changed_fields::text, new.previous_values_digest)
      is not distinct from
      (old.id, old.created_at, old.organization_id, old.actor_id, old.action, old.recipient, old.entity_type, old.record_id, old.occurred_at, old.changed_fields::text, old.previous_values_digest)
  then
    return new;
  end if;
  raise exception 'phi_audit_event rows cannot be changed';`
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
