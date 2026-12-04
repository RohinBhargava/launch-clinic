import {
  defineComplianceEntity,
  fp,
  RetentionDuration
} from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';

// The values a change to a coding record replaced: the record's version
// history. Each row belongs to one audit event (auditEventId), whose digest of
// these values shows whether the history was altered. The audit event itself
// holds no health data and is never changed or deleted. Kept six years (HIPAA
// documentation retention), then deleted; erased with the patient on a
// subject erasure request.
export const PhiRecordHistory = defineComplianceEntity({
  name: 'PhiRecordHistory',
  retention: {
    duration: RetentionDuration.years(6),
    action: 'delete'
  },
  indexes: [{ properties: ['organizationId', 'recordId'] }],
  triggers: [
    {
      // Never changed. Deleted only when six years old (retention), or when
      // the same transaction wrote the audit event recording that delete
      // (erasure); see phi_audit_event's marks_history_delete trigger.
      name: 'append_only',
      timing: 'before',
      events: ['update', 'delete'],
      forEach: 'row',
      body: `if tg_op = 'DELETE' and (position(',' || old.id::text || ',' in coalesce(current_setting('app.audited_history_deletes', true), '') || ',') > 0 or (old.created_at < now() - interval '6 years' and exists (select 1 from pg_auth_members m join pg_roles r on r.oid = m.roleid join pg_roles u on u.oid = m.member where r.rolname = 'phi_audit_archiver' and u.rolname = session_user))) then return old; end if; raise exception 'phi_record_history rows cannot be changed, or deleted without an audit event';`
    }
  ],
  properties: {
    ...sqlBaseProperties,
    organizationId: fp.uuid().index().compliance('none'),
    auditEventId: fp.string().unique().compliance('none'),
    entityType: fp.string().compliance('none'),
    recordId: fp.string().compliance('none'),
    // The patient the record belongs to, for subject erasure; null for
    // history that is not about one patient's care.
    patientId: fp.uuid().nullable().index().compliance('none'),
    previousValues: fp.json<Record<string, unknown>>().compliance('phi')
  },
  userIdField: 'patientId'
});

export type PhiRecordHistory = InferEntity<typeof PhiRecordHistory>;
