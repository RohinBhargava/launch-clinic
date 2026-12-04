import {
  defineComplianceEntity,
  fp,
  RetentionDuration
} from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';

// One read or change of a patient's coding record (patient, encounter, its
// diagnoses and charges, the claim and its denials): who, what, which record,
// when, and for a change which fields it touched. The values a change replaced
// are kept in PhiRecordHistory (erasable), and this row keeps only their keyed
// digest. The database refuses every update and truncate, and every delete
// made through the application's own login. Six years after the access (the
// HIPAA documentation period) the scheduled retention run's archiver login,
// and only it, may delete the row.
export const PhiAuditEvent = defineComplianceEntity({
  name: 'PhiAuditEvent',
  retention: {
    duration: RetentionDuration.years(6),
    action: 'delete',
    from: 'occurredAt'
  },
  indexes: [
    { properties: ['organizationId', 'recordId', 'occurredAt'] },
    { properties: ['occurredAt'] }
  ],
  triggers: [
    {
      name: 'append_only',
      timing: 'before',
      events: ['update', 'delete'],
      forEach: 'row',
      body: `if tg_op = 'DELETE' and old.occurred_at < now() - interval '6 years' and exists (select 1 from pg_auth_members m join pg_roles r on r.oid = m.roleid join pg_roles u on u.oid = m.member where r.rolname = 'phi_audit_archiver' and u.rolname = session_user) then return old; end if; raise exception 'phi_audit_event rows cannot be changed or deleted';`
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
