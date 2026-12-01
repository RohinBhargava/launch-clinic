import {
  recordJobOutcome,
  runJobInTraceContext,
  safeErrorFields
} from '@launch-clinic/monitoring';
import type { BaseVisitsService } from './visits.service';

type Logger = {
  info: (message: string, ...args: unknown[]) => void;
  error: (message: string, ...args: unknown[]) => void;
};
type Orm = {
  em: {
    fork: () => {
      getConnection: () => {
        execute: (sql: string, params?: unknown[]) => Promise<unknown>;
      };
    };
  };
  config: { get: (key: 'schema') => unknown };
};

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
const STALE_RUNNING = '5 minutes';
const QUEUE = 'visit-summaries';

function table(orm: Orm): string {
  const schema = orm.config.get('schema');
  return typeof schema === 'string' && schema && schema !== 'public'
    ? `"${schema}"."visit_summary_job"`
    : '"visit_summary_job"';
}

/**
 * Claims up to `limit` due jobs in one statement. `for update skip locked`
 * lets several instances work the queue without taking the same job.
 */
export async function claimDueSummaryJobs(
  orm: Orm,
  limit: number
): Promise<ClaimedJob[]> {
  const jobs = table(orm);
  return (await orm.em.fork().getConnection().execute(
    `update ${jobs} set "status" = 'running', "attempts" = "attempts" + 1, "updated_at" = now()
     where "id" in (
       select "id" from ${jobs}
       where ("status" = 'pending' and ("next_attempt_at" is null or "next_attempt_at" <= now()))
          or ("status" = 'running' and "updated_at" < now() - interval '${STALE_RUNNING}')
       order by "created_at"
       limit ?
       for update skip locked
     )
     returning "id", "attempts", "organization_id", "requested_by", "correlation_id", "trace_parent", "trace_state"`,
    [limit]
  )) as ClaimedJob[];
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
          options
            .forClinic(job.organization_id, job.requested_by)
            .generateSummary(job.id)
      );
      recordJobOutcome(
        options.otel,
        QUEUE,
        written ? 'succeeded' : 'failed',
        performance.now() - started
      );
    } catch (error) {
      recordJobOutcome(options.otel, QUEUE, 'failed', performance.now() - started);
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
  options: Parameters<typeof runDueSummaryJobs>[0] & { intervalMs?: number }
): () => void {
  let stopped = false;
  const interval = options.intervalMs ?? 2_000;
  const loop = async () => {
    while (!stopped) {
      let worked = 0;
      try {
        worked = await runDueSummaryJobs(options);
      } catch (error) {
        options.logger.error('Summary worker poll failed', {
          queue: QUEUE,
          ...safeErrorFields(error)
        });
      }
      if (worked === 0) {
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
