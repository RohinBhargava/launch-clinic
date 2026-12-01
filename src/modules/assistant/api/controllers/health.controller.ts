import { handlers, readinessHandler, schemaValidator } from '@launch-clinic/core';
import { ci, tokens } from '../../bootstrapper';
import { healthContract } from '../contracts/health.contract';

const ready = readinessHandler({ service: 'assistant', orm: ci.resolve(tokens.Orm) });

export const readiness = handlers.get(
  schemaValidator,
  healthContract.readiness.path,
  healthContract.readiness.details,
  async (req, res) => {
    await ready(req, res);
  }
);
