/**
 * The visit-summary worker as its own process: polls the summary job table
 * and writes summaries with the model gateway, apart from the web tier.
 * Run the server with SUMMARY_WORKER=separate when this runs.
 */
import { setupRls, setupTenantFilter } from '@forklaunch/core/persistence';
import { installGracefulShutdown } from '@launch-clinic/core';
import { safeErrorFields } from '@launch-clinic/monitoring';
import { ci, tokens } from './bootstrapper';
import { startSummaryWorker } from './domain/services/summaryWorker';
import { summaryWorkerOptions } from './domain/utils/summaryWorkerOptions.util';

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);
const orm = ci.resolve(tokens.Orm);
setupTenantFilter(orm, { logger: openTelemetryCollector });
setupRls(orm, { logger: openTelemetryCollector });

try {
  const stop = startSummaryWorker(summaryWorkerOptions());
  openTelemetryCollector.info('Visit summary worker started', {
    service: 'visits-worker'
  });
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
  installGracefulShutdown({
    service: 'visits-worker',
    logger: openTelemetryCollector,
    orm
  });
} catch (error) {
  openTelemetryCollector.error('Failed to start the summary worker', {
    service: 'visits-worker',
    ...safeErrorFields(error)
  });
  process.exit(1);
}
