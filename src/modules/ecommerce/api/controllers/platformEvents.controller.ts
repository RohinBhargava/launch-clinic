import { safeErrorFields } from '@launch-clinic/monitoring';
import { ci, tokens } from '../../bootstrapper';
import { handlers, schemaValidator, string } from '@launch-clinic/core';
import {
  PlatformEventVerificationError,
  verifyPlatformEvent
} from '@forklaunch/core/http';
import { platformEventHandlers } from '../platformEvents';
import { MAX_WEBHOOK_BODY_BYTES } from '../../domain/utils/webhookLimits.util';
import { PlatformEventInProgressError } from '../platformEvents/payments';

/**
 * Receives an event the ForkLaunch platform delivered, verifies it was signed
 * with this instance's key, and hands it to the feature's handler
 * (api/platformEvents/<feature>.ts). Deliveries can repeat: handlers dedupe
 * on event.id. A non-2xx answer makes the platform retry.
 */
export const receivePlatformEvent = handlers.post(
  schemaValidator,
  '/:feature',
  {
    name: 'ReceivePlatformEvent',
    access: 'public',
    summary: 'Receives a signed event from the ForkLaunch platform',
    params: { feature: string.max(64) },
    body: schemaValidator.unknown,
    responses: { 200: string, 400: string, 401: string, 404: string, 409: string }
  },
  async (req, res) => {
    const rawBody = (req as { _rawBody?: Buffer })._rawBody;
    if (rawBody && rawBody.length > MAX_WEBHOOK_BODY_BYTES) {
      res.status(400).send('Event body too large');
      return;
    }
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
        body: rawBody ?? req.body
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
    try {
      await handler(event);
    } catch (error) {
      if (error instanceof PlatformEventInProgressError) {
        res
          .status(409)
          .send('This event is being handled by another delivery; retry later');
        return;
      }
      throw error;
    }
    res.status(200).send('ok');
  }
);
