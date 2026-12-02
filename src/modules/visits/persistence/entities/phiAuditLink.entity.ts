import {
  defineComplianceEntity,
  fp,
  RetentionDuration
} from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';

// Which record an audit event was about. Kept apart from the append-only
// audit row so that erasing a patient deletes these links (for the patient
// and their visits) while the audit trail itself is never changed: what was
// done, by whom and when stays, and it no longer names the person.
export const PhiAuditLink = defineComplianceEntity({
  name: 'PhiAuditLink',
  retention: {
    duration: RetentionDuration.years(6),
    action: 'delete'
  },
  indexes: [{ properties: ['organizationId', 'recordId'] }],
  properties: {
    ...sqlBaseProperties,
    organizationId: fp.string().index().compliance('none'),
    auditEventId: fp.string().unique().compliance('none'),
    entityType: fp.string().compliance('none'),
    recordId: fp.string().compliance('none')
  }
});

export type PhiAuditLink = InferEntity<typeof PhiAuditLink>;
