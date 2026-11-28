import { forklaunchRouter, schemaValidator } from '@launch-clinic/core';
import { ci, tokens } from '../../bootstrapper';
import { seedDemo } from '../controllers/demo.controller';

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);

export const demoRouter = forklaunchRouter(
  '/internal',
  schemaValidator,
  openTelemetryCollector
);

export const seedDemoRoute = demoRouter.post('/demo/seed', seedDemo);
