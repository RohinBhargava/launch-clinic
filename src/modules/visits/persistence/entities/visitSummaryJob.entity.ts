import {
  defineComplianceEntity,
  fp,
  RetentionDuration
} from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { visitsBaseProperties } from '../visitsBaseProperties';
import { SummaryJobStatus } from '../../domain/enum/summaryJobStatus.enum';

// A request to write a visit's summary with the model gateway, worked off by
// the visits service's summary worker instead of inside the request.
export const VisitSummaryJob = defineComplianceEntity({
  name: 'VisitSummaryJob',
  retention: {
    duration: RetentionDuration.days(30),
    action: 'delete'
  },
  indexes: [
    { properties: ['status', 'nextAttemptAt'] },
    { properties: ['status', 'createdAt'] },
    // Failed jobs kept for inspection, newest first; stalled running jobs.
    { properties: ['organizationId', 'status', 'updatedAt', 'id'] },
    { properties: ['status', 'updatedAt'] }
  ],
  properties: {
    ...visitsBaseProperties,
    organizationId: fp.string().index().compliance('none'),
    visitId: fp.string().index().compliance('none'),
    // Who asked for it, recorded as the actor of the summary change.
    requestedBy: fp.string().compliance('none'),
    status: fp.enum(() => SummaryJobStatus).compliance('none'),
    attempts: fp.integer().default(0).compliance('none'),
    nextAttemptAt: fp.datetime().nullable().compliance('none'),
    // Error type and status only: no message text, which can quote the visit.
    lastError: fp.string().nullable().compliance('none'),
    correlationId: fp.string().nullable().compliance('none'),
    // W3C trace context of the request that queued it, so the job's spans
    // join that trace.
    traceParent: fp.string().nullable().compliance('none'),
    traceState: fp.string().nullable().compliance('none'),
    // The model's answer, kept as soon as it arrives: a job run again after a
    // stall reuses it instead of asking the model a second time.
    result: fp.string().nullable().compliance('phi')
  }
});

export type VisitSummaryJob = InferEntity<typeof VisitSummaryJob>;
