import { ci, tokens } from '../../bootstrapper';

/** What the summary worker needs, whether it runs in the server or alone. */
export function summaryWorkerOptions() {
  const openTelemetryCollector = ci.resolve(tokens.OtelCollector);
  const visitsForJob = ci.scopedResolver(tokens.VisitsService);
  return {
    orm: ci.resolve(tokens.Orm),
    forClinic: (organizationId: string, actorId: string) =>
      visitsForJob({ context: { tenantId: organizationId, actorId } }),
    logger: openTelemetryCollector,
    otel: openTelemetryCollector
  };
}
