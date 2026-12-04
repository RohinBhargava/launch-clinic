import {
  defineComplianceEntity,
  fp,
  RetentionDuration
} from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';

// The protected values a change to a patient or visit replaced: the record's
// version history. Each row belongs to one audit event (auditEventId), whose
// digest of these values shows whether the history was altered. Kept six
// years (HIPAA documentation retention), then deleted; erased with the
// patient on a subject erasure request.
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
      body: `if tg_op = 'DELETE' and (old.created_at < now() - interval '6 years' or position(',' || old.id::text || ',' in coalesce(current_setting('app.audited_history_deletes', true), '') || ',') > 0) then return old; end if; raise exception 'phi_record_history rows cannot be changed, or deleted without an audit event';`
    }
  ],
  properties: {
    ...sqlBaseProperties,
    organizationId: fp.string().index().compliance('none'),
    auditEventId: fp.string().unique().compliance('none'),
    entityType: fp.string().compliance('none'),
    recordId: fp.string().compliance('none'),
    previousValues: fp.json<Record<string, unknown>>().compliance('phi')
  }
});

export type PhiRecordHistory = InferEntity<typeof PhiRecordHistory>;
