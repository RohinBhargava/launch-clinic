import {
  defineComplianceEntity,
  fp,
  RetentionDuration
} from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';

// One read or change of a patient's or visit's health record: who, what,
// which record, when, and for a change the values it replaced. Rows are only
// ever inserted; the app has no path that updates or deletes them. Kept six
// years (HIPAA documentation retention), then deleted.
export const PhiAuditEvent = defineComplianceEntity({
  name: 'PhiAuditEvent',
  retention: {
    duration: RetentionDuration.years(6),
    action: 'delete'
  },
  indexes: [{ properties: ['organizationId', 'recordId', 'occurredAt'] }],
  properties: {
    ...sqlBaseProperties,
    organizationId: fp.string().index().compliance('none'),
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
