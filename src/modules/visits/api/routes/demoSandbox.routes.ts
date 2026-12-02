import { forklaunchRouter, schemaValidator } from '@launch-clinic/core';
import { ci, tokens } from '../../bootstrapper';
import { demoSandboxContract } from '../contracts/demoSandbox.contract';
import {
  seedDemoSandbox,
  sweepDemoSandboxes
} from '../controllers/demoSandbox.controller';

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);

export const demoSandboxRouter = forklaunchRouter(
  demoSandboxContract.basePath,
  schemaValidator,
  openTelemetryCollector
);

export const seedDemoSandboxRoute = demoSandboxRouter.post(
  demoSandboxContract.seed.path,
  seedDemoSandbox
);
export const sweepDemoSandboxesRoute = demoSandboxRouter.post(
  demoSandboxContract.sweep.path,
  sweepDemoSandboxes
);
