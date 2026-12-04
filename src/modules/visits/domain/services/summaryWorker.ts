import { withAuditActor } from '../utils/phiAuditSubscriber';
import {
  recordJobOutcome,
  runJobInTraceContext,
  safeErrorFields,
  MAX_CONSECUTIVE_POLL_FAILURES,
  pollRetryDelayMs,
  isTransientPollError
} from '@launch-clinic/monitoring';
import {
  getSuperAdminContext,
  wrapEmWithTenantContext
} from '@forklaunch/core/persistence';
import { LockMode } from '@mikro-orm/core';
import type { EntityManager } from '@mikro-orm/postgresql';
import { SummaryJobStatus } from '../enum/summaryJobStatus.enum';
import { VisitSummaryJob } from '../../persistence/entities/visitSummaryJob.entity';
import type { BaseVisitsService } from './visits.service';

type Logger = {
  info: (message: string, ...args: unknown[]) => void;
  error: (message: string, ...args: unknown[]) => void;
};
const QUEUE = 'visit-summaries';

type Orm = { em: EntityManager };

type ClaimedJob = {
  id: string;
  attempts: number;
  organization_id: string;
  requested_by: string;
  correlation_id: string | null;
  trace_parent: string | null;
  trace_state: string | null;
};

/** A job left `running` this long by a stopped worker is picked up again. */
const STALE_RUNNING_MS = 5 * 60 * 1000;

const CLAIM_FIELDS = [
  'id',
  'attempts',
  'status',
  'organizationId',
  'requestedBy',
  'correlationId',
  'traceParent',
  'traceState',
  'updatedAt'
] as const;

/**
 * Claims up to `limit` due jobs. The queue serves every clinic, so the claim
 * reads across organizations on purpose (tenant filter off, no encryption
 * tenant: the claim never loads the encrypted result). `for update skip
 * locked` lets several instances work the queue without taking the same
 * job; each job then runs bound to its own clinic.
 */
export async function claimDueSummaryJobs(
  orm: Orm,
  limit: number
): Promise<ClaimedJob[]> {
  const queueEm = wrapEmWithTenantContext(
    getSuperAdminContext(orm.em),
    undefined
  ) as EntityManager;
  return queueEm.transactional(async (em) => {
    const now = new Date();
    const jobs = await em.find(
      VisitSummaryJob,
      {
        $or: [
          {
            status: SummaryJobStatus.PENDING,
            $or: [{ nextAttemptAt: null }, { nextAttemptAt: { $lte: now } }]
          },
          {
            status: SummaryJobStatus.RUNNING,
            updatedAt: { $lt: new Date(now.getTime() - STALE_RUNNING_MS) }
          }
        ]
      },
      {
        fields: [...CLAIM_FIELDS],
        orderBy: { createdAt: 'asc' },
        limit,
        lockMode: LockMode.PESSIMISTIC_PARTIAL_WRITE
      }
    );
    for (const job of jobs) {
      em.assign(job, {
        status: SummaryJobStatus.RUNNING,
        attempts: job.attempts + 1
      });
    }
    await em.flush();
    return jobs.map((job) => ({
      id: job.id,
      attempts: job.attempts,
      organization_id: job.organizationId,
      requested_by: job.requestedBy,
      correlation_id: job.correlationId ?? null,
      trace_parent: job.traceParent ?? null,
      trace_state: job.traceState ?? null
    }));
  });
}

/**
 * Works off due summary jobs. Each runs in its own clinic-bound service, as
 * the person who asked for it, inside a span that carries the request id of
 * the request that queued it.
 */
export async function runDueSummaryJobs(options: {
  orm: Orm;
  forClinic: (organizationId: string, actorId: string) => BaseVisitsService;
  logger: Logger;
  otel: Parameters<typeof recordJobOutcome>[0];
  limit?: number;
}): Promise<number> {
  const claimed = await claimDueSummaryJobs(options.orm, options.limit ?? 5);
  for (const job of claimed) {
    const started = performance.now();
    try {
      const written = await runJobInTraceContext(
        QUEUE,
        job.id,
        {
          correlationId: job.correlation_id ?? undefined,
          traceparent: job.trace_parent ?? undefined,
          tracestate: job.trace_state ?? undefined
        },
        () =>
          withAuditActor(job.requested_by, () =>
            options
              .forClinic(job.organization_id, job.requested_by)
              .generateSummary(job.id)
          )
      );
      recordJobOutcome(
        options.otel,
        QUEUE,
        written ? 'succeeded' : 'failed',
        performance.now() - started
      );
    } catch (error) {
      recordJobOutcome(
        options.otel,
        QUEUE,
        'failed',
        performance.now() - started
      );
      options.logger.error('Summary job failed', {
        queue: QUEUE,
        jobId: job.id,
        attempt: job.attempts,
        correlationId: job.correlation_id ?? undefined,
        ...safeErrorFields(error)
      });
      // Settled by the same retry policy as a failed model call, so a job
      // that keeps throwing stops after its last attempt.
      try {
        await options
          .forClinic(job.organization_id, job.requested_by)
          .settleSummaryFailure(job.id, Number(job.attempts), error);
      } catch (settleError) {
        options.logger.error('Summary job could not be settled', {
          queue: QUEUE,
          jobId: job.id,
          ...safeErrorFields(settleError)
        });
      }
    }
  }
  return claimed.length;
}

/** Polls for summary jobs without overlapping itself; returns a stop function. */
export function startSummaryWorker(
  options: Parameters<typeof runDueSummaryJobs>[0] & {
    intervalMs?: number;
    // What happens when polling has failed too many times in a row: by
    // default the process exits, and its orchestrator starts a fresh one.
    onGiveUp?: () => void;
  }
): () => void {
  let stopped = false;
  let failures = 0;
  const interval = options.intervalMs ?? 2_000;
  const loop = async () => {
    while (!stopped) {
      let worked = 0;
      try {
        worked = await runDueSummaryJobs(options);
        failures = 0;
      } catch (error) {
        failures += 1;
        options.logger.error('Summary worker poll failed', {
          queue: QUEUE,
          consecutiveFailures: failures,
          ...safeErrorFields(error)
        });
        const transient = isTransientPollError(error);
        if (!transient || failures >= MAX_CONSECUTIVE_POLL_FAILURES) {
          // A failure that is not transient fails the same way every time:
          // stop now rather than retry it.
          options.logger.error(
            transient
              ? 'Summary worker giving up after repeated poll failures'
              : 'Summary worker stopping on a failure a retry cannot fix',
            {
              queue: QUEUE,
              consecutiveFailures: failures
            }
          );
          stopped = true;
          (options.onGiveUp ?? (() => process.exit(1)))();
          return;
        }
      }
      if (failures > 0) {
        // After a failed poll, wait longer each time (jittered).
        await new Promise((resolve) =>
          setTimeout(resolve, pollRetryDelayMs(failures, interval))
        );
      } else if (worked === 0) {
        await new Promise((resolve) =>
          setTimeout(resolve, interval + Math.floor(Math.random() * 500))
        );
      }
    }
  };
  void loop();
  return () => {
    stopped = true;
  };
}
