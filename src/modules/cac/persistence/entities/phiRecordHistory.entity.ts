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
