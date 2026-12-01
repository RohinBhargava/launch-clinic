import { handlers, readinessHandler, schemaValidator } from '@launch-clinic/core';
import { ci, tokens } from '../../bootstrapper';
import { healthContract } from '../contracts/health.contract';

const cache = ci.resolve(tokens.TtlCache);
const PROBE_KEY = 'readiness:assistant';

const ready = readinessHandler({
  service: 'assistant',
  orm: ci.resolve(tokens.Orm),
  // Redis: one short-lived write and read back.
  checks: {
    cache: async () => {
      await cache.putRecord({ key: PROBE_KEY, value: 'ok', ttlMilliseconds: 10_000 });
      await cache.readRecord(PROBE_KEY);
    }
  }
});

export const readiness = handlers.get(
  schemaValidator,
  healthContract.readiness.path,
  healthContract.readiness.details,
  async (req, res) => {
    await ready(req, res);
  }
);
