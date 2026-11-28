import type { PlatformEvent } from '@forklaunch/core/http';

/**
 * SMS events from the ForkLaunch platform (AWS End User Messaging SMS),
 * already verified as signed with this instance's key.
 *
 * Deliveries can repeat: dedupe on `event.id` before acting. Never log
 * `data.body` of a received text — it is whatever the person typed.
 */
export async function handle(event: PlatformEvent): Promise<void> {
  switch (event.type) {
    case 'sms.delivered': {
      // event.data is a SmsDeliveredData. The carrier confirmed delivery of event.data.messageId.
      return;
    }
    case 'sms.failed': {
      // event.data is a SmsFailedData. event.data.messageId was not delivered (event.data.reason); fall back to email?
      return;
    }
    case 'sms.received': {
      // event.data is a SmsReceivedData. A reply from event.data.from. STOP/HELP are handled by the platform and the
      // carrier; event.data.keyword says when the text was one.
      return;
    }
    case 'sms.opted_out': {
      // event.data is a SmsOptedOutData. event.data.phone texted STOP: the platform now refuses sends to it (422).
      // Record it so the product stops offering texts to that person.
      return;
    }
    default:
      return;
  }
}
