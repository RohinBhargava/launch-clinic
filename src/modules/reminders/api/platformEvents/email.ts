import type { PlatformEvent } from '@forklaunch/core/http';

/**
 * Email delivery events from the ForkLaunch platform (Amazon SES), verified
 * by the platform-events controller before they reach this handler.
 *
 *   email.delivered   the recipient's mail server accepted the message
 *   email.bounced     it was refused; `permanent` bounces are suppressed by
 *                     the platform (a later send to the address answers 422)
 *   email.complained  the recipient marked it as spam; also suppressed
 *
 * `data.messageId` is what EmailClient.send returned. Deliveries can repeat;
 * nothing here changes state, so a repeat has no effect.
 */
export async function handle(event: PlatformEvent): Promise<void> {
  switch (event.type) {
    case 'email.delivered':
      break;
    case 'email.bounced':
    case 'email.complained':
      // TODO: mark event.data.recipients (an EmailEventData) undeliverable (for example on the user
      // record) so the app stops sending to them and can ask for a new address.
      break;
    default:
      break;
  }
}
