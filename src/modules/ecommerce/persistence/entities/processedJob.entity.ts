import { sqlBaseProperties } from '@launch-clinic/core';
import {
  defineComplianceEntity,
  fp,
  RetentionDuration
} from '@forklaunch/core/persistence';

/**
 * One row per queued job whose side effects have been applied. The worker
 * inserts it in the same transaction as the job's database changes, so a job
 * delivered twice (a retry after a crash, a redelivered message) finds its
 * row and applies nothing the second time.
 */
export const ProcessedJob = defineComplianceEntity({
  name: 'ProcessedJob',
  retention: {
    duration: RetentionDuration.days(90),
    action: 'delete'
  },
  properties: {
    ...sqlBaseProperties,
    queue: fp.string().compliance('none'),
    jobId: fp.string().compliance('none')
  },
  uniques: [{ properties: ['queue', 'jobId'] }]
});
