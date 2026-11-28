import { forklaunchRouter, schemaValidator } from '@launch-clinic/core';
import { ci, tokens } from '../../bootstrapper';
import { demoContract } from '../contracts/demo.contract';
import { seedDemo } from '../controllers/demo.controller';

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);

export const demoRouter = forklaunchRouter(
  demoContract.basePath,
  schemaValidator,
  openTelemetryCollector
);

export const seedDemoRoute = demoRouter.post(
  demoContract.seedDemo.path,
  seedDemo
);
