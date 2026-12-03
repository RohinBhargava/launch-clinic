import { forklaunchRouter, schemaValidator } from '@launch-clinic/core';
import { ci, tokens } from '../../bootstrapper';
import { healthContract } from '../contracts/health.contract';
import { readiness } from '../controllers/health.controller';

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);

export const healthRouter = forklaunchRouter(
  healthContract.basePath,
  schemaValidator,
  openTelemetryCollector
);

export const readinessRoute = healthRouter.get(
  healthContract.readiness.path,
  readiness
);
