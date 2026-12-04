import { safeErrorFields } from '@launch-clinic/monitoring';
import { ci, tokens } from '../../bootstrapper';
import { handlers, schemaValidator } from '@launch-clinic/core';
import { platformEventsContract } from '../contracts/platformEvents.contract';
import {
  PlatformEventVerificationError,
  verifyPlatformEvent
} from '@forklaunch/core/http';
import { platformEventHandlers } from '../platformEvents';

/**
 * Receives an event the ForkLaunch platform delivered, verifies it was signed
 * with this instance's key, and hands it to the feature's handler
 * (api/platformEvents/<feature>.ts). Deliveries can repeat: handlers dedupe
 * on event.id. A non-2xx answer makes the platform retry.
 */
export const receivePlatformEvent = handlers.post(
  schemaValidator,
  platformEventsContract.receivePlatformEvent.path,
  platformEventsContract.receivePlatformEvent.details,
  async (req, res) => {
    const handler = platformEventHandlers[req.params.feature];
    if (!handler) {
      res.status(404).send('No handler for this event type');
      return;
    }
    let event;
    try {
      event = verifyPlatformEvent({
        method: 'POST',
        path: `/platform-events/${req.params.feature}`,
        headers: req.headers as Record<string, string | string[] | undefined>,
        body: (req as { _rawBody?: Buffer })._rawBody ?? req.body
      });
    } catch (error) {
      if (error instanceof PlatformEventVerificationError) {
        // The reason stays in the service log; the caller learns only that
        // the signature was refused.
        ci.resolve(tokens.OtelCollector).warn('Platform event refused', {
          feature: req.params.feature,
          ...safeErrorFields(error)
        });
        res.status(401).send('Event signature could not be verified');
        return;
      }
      throw error;
    }
    await handler(event);
    res.status(200).send('ok');
  }
);
