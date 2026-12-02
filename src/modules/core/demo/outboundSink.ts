import { randomUUID } from 'node:crypto';
import { getEnvVar } from '@forklaunch/common';

/**
 * The demo sink for email and text messages.
 *
 * On a locked demo (DEMO_LOCKED=true, the public copy where anyone can try the
 * app) nothing is emailed or texted to anyone. Every patient there has an
 * example.com address and a 555-01xx number, which reach nobody, and a
 * visitor could otherwise press "Send reminder" all day and have the
 * platform's email and text gateway deliver to addresses that bounce. Instead
 * the message stops here: it is logged (channel and kind, never the address
 * or the text), and the caller gets a message id starting `demo-sink-`, so
 * the visit still shows its reminder as sent.
 *
 * Off a locked demo (local development, a real deployment) the client is
 * returned as it is and messages go through the gateway as usual.
 */
export const isDemoLocked = (): boolean =>
  (getEnvVar('DEMO_LOCKED') ?? '').trim().toLowerCase() === 'true';

type Sender = { send: (request: never) => Promise<{ messageId: string }> };

export function keepInDemoSink<Client extends Sender>(
  client: Client,
  options: {
    channel: 'email' | 'sms';
    log: (message: string, meta: Record<string, unknown>) => void;
    enabled?: boolean;
  }
): Client {
  if (!(options.enabled ?? isDemoLocked())) return client;
  return new Proxy(client, {
    get(target, property, receiver) {
      if (property !== 'send') return Reflect.get(target, property, receiver);
      return async (request: { tags?: Record<string, string> }) => {
        const messageId = `demo-sink-${randomUUID()}`;
        options.log('Message kept in the demo sink; nothing was sent', {
          channel: options.channel,
          kind: request?.tags?.kind,
          messageId
        });
        return options.channel === 'sms'
          ? { messageId, segments: 0 }
          : { messageId };
      };
    }
  });
}
