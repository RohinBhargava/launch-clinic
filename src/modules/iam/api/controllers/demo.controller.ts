import { bindRuntimeAuth, handlers, schemaValidator } from '@launch-clinic/core';
import { BetterAuth } from '../../auth';
import { ci, tokens } from '../../bootstrapper';
import {
  DemoSeedNotConfiguredError,
  DemoSeedService
} from '../../domain/services/demoSeed.service';
import { demoContract } from '../contracts/demo.contract';

const HMAC_SECRET_KEY = ci.resolve(tokens.HMAC_SECRET_KEY);
// Replay nonces are shared by every IAM instance (in the database).
const HMAC_NONCE_STORE = ci.resolve(tokens.HmacNonceStore);
const demoSeedService = new DemoSeedService(
  ci.resolve(tokens.BetterAuth) as BetterAuth
);

export const seedDemo = handlers.post(
  schemaValidator,
  demoContract.seedDemo.path,
  bindRuntimeAuth(demoContract.seedDemo.details, {
    secretKeys: { default: HMAC_SECRET_KEY },
    nonceStore: HMAC_NONCE_STORE
  }),
  async (_req, res) => {
    try {
      res.status(200).json(await demoSeedService.seed());
    } catch (error) {
      // Names the missing settings; never a value.
      if (error instanceof DemoSeedNotConfiguredError) {
        res.status(409).send(error.message);
        return;
      }
      throw error;
    }
  }
);
