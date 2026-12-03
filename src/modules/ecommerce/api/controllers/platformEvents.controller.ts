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
      res.status(404).send(`No handler for ${req.params.feature} events`);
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
        res.status(401).send(error.message);
        return;
      }
      throw error;
    }
    try {
      await handler(event);
    } catch (error) {
      if (error instanceof PlatformEventInProgressError) {
        res.status(409).send(error.message);
        return;
      }
      throw error;
    }
    res.status(200).send('ok');
  }
);
