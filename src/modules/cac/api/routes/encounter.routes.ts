import { forklaunchRouter, schemaValidator } from '@launch-clinic/core';
import { ci, tokens } from '../../bootstrapper';
import { recordEncounter } from '../controllers/encounter.controller';

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);

export const encounterRouter = forklaunchRouter(
  '/encounter',
  schemaValidator,
  openTelemetryCollector
);

export const recordEncounterRoute = encounterRouter.put('/:id', recordEncounter);
