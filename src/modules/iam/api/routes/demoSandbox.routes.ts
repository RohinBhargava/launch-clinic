import { forklaunchRouter, schemaValidator } from '@launch-clinic/core';
import { ci, tokens } from '../../bootstrapper';
import {
  demoSandboxContract,
  demoSandboxInternalContract
} from '../contracts/demoSandbox.contract';
import {
  demoSandboxStatus,
  dueDemoSandboxes,
  purgeDemoSandboxAccounts,
  startDemoSandbox,
  switchDemoSandboxRole
} from '../controllers/demoSandbox.controller';

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);

// The website's "Try the demo" calls.
export const demoSandboxRouter = forklaunchRouter(
  demoSandboxContract.basePath,
  schemaValidator,
  openTelemetryCollector
);
export const demoSandboxStatusRoute = demoSandboxRouter.get(
  demoSandboxContract.status.path,
  demoSandboxStatus
);
export const startDemoSandboxRoute = demoSandboxRouter.post(
  demoSandboxContract.start.path,
  startDemoSandbox
);
export const switchDemoSandboxRoleRoute = demoSandboxRouter.post(
  demoSandboxContract.switchRole.path,
  switchDemoSandboxRole
);

// The sandbox sweep's calls, from the visits service.
export const demoSandboxInternalRouter = forklaunchRouter(
  demoSandboxInternalContract.basePath,
  schemaValidator,
  openTelemetryCollector
);
export const dueDemoSandboxesRoute = demoSandboxInternalRouter.post(
  demoSandboxInternalContract.due.path,
  dueDemoSandboxes
);
export const purgeDemoSandboxAccountsRoute = demoSandboxInternalRouter.post(
  demoSandboxInternalContract.purgeAccounts.path,
  purgeDemoSandboxAccounts
);
