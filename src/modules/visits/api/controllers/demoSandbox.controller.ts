import { getEnvVar } from '@forklaunch/common';
import {
  bindRuntimeAuth,
  handlers,
  schemaValidator
} from '@launch-clinic/core';
import { ci, tokens } from '../../bootstrapper';
import { DemoSandboxService } from '../../domain/services/demoSandbox.service';
import { isScheduledCall } from '../../domain/utils/scheduledCall.util';
import { demoSandboxContract } from '../contracts/demoSandbox.contract';

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);
const HMAC_SECRET_KEY = ci.resolve(tokens.HMAC_SECRET_KEY);
const SCHEDULE_SECRET = ci.resolve(tokens.FORKLAUNCH_SCHEDULE_SECRET);
const DEMO_SEED_SECRET = ci.resolve(tokens.DEMO_SEED_SECRET);
// The seed and the purge work one sandbox clinic at a time, each through a
// manager this factory binds to that clinic.
const entityManagerFactory = ci.scopedResolver(tokens.EntityMgr);
const entityManagerFor = (organizationId: string) =>
  entityManagerFactory({ context: { tenantId: organizationId } });

const service = () =>
  new DemoSandboxService(entityManagerFor, openTelemetryCollector, {
    iamUrl: ci.resolve(tokens.IAM_URL),
    urls: {
      cac: ci.resolve(tokens.CAC_URL),
      ecommerce: ci.resolve(tokens.ECOMMERCE_URL),
      reminders: ci.resolve(tokens.REMINDERS_URL),
      // The assistant keeps no clinic data today; its purge route is there
      // so anything it stores later is swept too.
      assistant: getEnvVar('ASSISTANT_URL') || undefined
    },
    hmacSecretKey: HMAC_SECRET_KEY
  });

export const seedDemoSandbox = handlers.post(
  schemaValidator,
  demoSandboxContract.seed.path,
  bindRuntimeAuth(demoSandboxContract.seed.details, {
    secretKeys: { default: HMAC_SECRET_KEY }
  }),
  async (req, res) => {
    res.status(200).json(await service().seed(req.body));
  }
);

// The platform's schedule signature, or the same signature made with
// DEMO_SEED_SECRET (x-demo-seed* headers), as for the demo reset.
const isSignedCall = (req: {
  method: string;
  originalUrl: string;
  headers: unknown;
}) => {
  const headers = req.headers as Record<string, string | string[] | undefined>;
  const call = { method: req.method, originalUrl: req.originalUrl, headers };
  return (
    isScheduledCall(call, SCHEDULE_SECRET) ||
    isScheduledCall(
      {
        ...call,
        headers: {
          'x-forklaunch-schedule': headers['x-demo-seed'],
          'x-forklaunch-schedule-timestamp': headers['x-demo-seed-timestamp'],
          'x-forklaunch-schedule-signature': headers['x-demo-seed-signature']
        }
      },
      DEMO_SEED_SECRET
    )
  );
};

export const sweepDemoSandboxes = handlers.post(
  schemaValidator,
  demoSandboxContract.sweep.path,
  demoSandboxContract.sweep.details,
  async (req, res) => {
    // Reachable from the internet: only a signed, recent call gets past here.
    if (!isSignedCall(req)) {
      res.status(401).send('Not a scheduled call');
      return;
    }
    res.status(200).json(await service().sweepExclusively());
  }
);
