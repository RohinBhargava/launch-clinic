import {
  defineComplianceEntity,
  fp,
  RetentionDuration
} from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';
import { SummaryJobStatus } from '../../domain/enum/summaryJobStatus.enum';

// A request to write a visit's summary with the model gateway, worked off by
// the visits service's summary worker instead of inside the request.
export const VisitSummaryJob = defineComplianceEntity({
  name: 'VisitSummaryJob',
  retention: {
    duration: RetentionDuration.days(30),
    action: 'delete'
  },
  indexes: [{ properties: ['status', 'nextAttemptAt'] }],
  properties: {
    ...sqlBaseProperties,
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
    traceState: fp.string().nullable().compliance('none')
  }
});

export type VisitSummaryJob = InferEntity<typeof VisitSummaryJob>;
