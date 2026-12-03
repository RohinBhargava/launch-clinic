import { recordRef } from '@launch-clinic/monitoring';
import {
  type EmailClient,
  OpenTelemetryCollector,
  SmsClient
} from '@forklaunch/core/http';
import { Metrics, recordBusinessEvent } from '@launch-clinic/monitoring';
import type { RemindersEventRecord } from '../types/remindersEventRecord.types';
import { reminderEmail, reminderText } from '../utils/reminderMessage.util';
import type { VisitsClient } from '../utils/visitsClient.util';
import {
  isRetryable,
  provablyNotSent,
  PermanentJobError,
  ReminderChannelsFailedError
} from '../utils/boundedWorkerConsumer';
import { withDeadline } from '../utils/deadline.util';

/** How long an email or text send may take before it is given up. */
export const GATEWAY_SEND_TIMEOUT_MS = 15_000;

export type ReminderDeliveryOutcome = 'sent' | 'skipped';
export type ReminderChannel = 'email' | 'sms';

// Sends the reminder for one queued job. The job holds ids; what the message
// needs (first name, where to send it, the time and the clinic's name) is read
// from the visits service at the moment of sending and never stored here.
export class ReminderDeliveryService {
  constructor(
    private readonly visits: VisitsClient,
    private readonly email: () => EmailClient,
    private readonly sms: SmsClient,
    private readonly openTelemetryCollector: OpenTelemetryCollector<Metrics>
  ) {}

  deliver = async (
    job: Pick<RemindersEventRecord, 'visitId' | 'organizationId'> & {
      sentAt?: Date | null;
      resend?: boolean;
      emailSentAt?: Date | null;
      smsSentAt?: Date | null;
    },
    hooks: {
      onSent?: () => void | Promise<void>;
      onChannelSent?: (channel: ReminderChannel) => void | Promise<void>;
      // Marks a channel as taken before its message goes out; false when
      // another delivery of this job already took it. Each channel is sent at
      // most once.
      claimChannel?: (channel: ReminderChannel) => Promise<boolean>;
      // Gives the channel back when its message could not be sent, so a retry
      // can send it.
      releaseChannel?: (channel: ReminderChannel) => Promise<void>;
    } = {}
  ): Promise<ReminderDeliveryOutcome> => {
    const target = { visitId: job.visitId, organizationId: job.organizationId };
    // An earlier run sent the message but could not tell visits: only that
    // step is repeated.
    if (job.sentAt) {
      await this.visits.markReminderSent(target);
      return 'sent';
    }

    const contact = await this.visits.getReminderContact(target);
    // Cancelled, completed, deleted or already reminded since it was queued.
    if (
      !contact ||
      (contact.alreadySent && !job.resend) ||
      contact.status !== 'scheduled'
    ) {
      this.openTelemetryCollector.info('Reminder skipped', {
        visitRef: recordRef(job.visitId)
      });
      return 'skipped';
    }

    const when = {
      clinicName: contact.clinicName,
      scheduledAt: new Date(contact.scheduledAt),
      timezone: contact.timezone
    };
    const message = reminderEmail({ ...when, firstName: contact.firstName });
    // Each channel is sent only with the patient's consent, and only once:
    // a channel an earlier attempt already delivered is not sent again.
    const channels: Array<{
      channel: ReminderChannel;
      send: () => Promise<unknown>;
    }> = [];
    if (contact.emailConsent && !job.emailSentAt)
      channels.push({
        channel: 'email',
        send: () =>
          withDeadline(
            this.email().send({
              to: contact.email,
              subject: message.subject,
              text: message.text,
              tags: { kind: 'visit-reminder' }
            }),
            GATEWAY_SEND_TIMEOUT_MS,
            'email gateway'
          )
      });
    if (contact.smsConsent && !job.smsSentAt)
      channels.push({
        channel: 'sms',
        send: () =>
          withDeadline(
            this.sms.send({
              to: contact.phone,
              // No name in a text: only when and where.
              body: reminderText(when),
              purpose: 'transactional'
            }),
            GATEWAY_SEND_TIMEOUT_MS,
            'SMS gateway'
          )
      });
    const alreadySent =
      (contact.emailConsent && job.emailSentAt != null) ||
      (contact.smsConsent && job.smsSentAt != null);
    if (channels.length === 0 && !alreadySent) {
      this.openTelemetryCollector.info(
        'Reminder skipped: the patient has not agreed to reminders',
        { visitRef: recordRef(job.visitId)}
      );
      return 'skipped';
    }

    let claimedElsewhere = false;
    const results = await Promise.allSettled(
      channels.map(async ({ channel, send }) => {
        if (hooks.claimChannel && !(await hooks.claimChannel(channel))) {
          claimedElsewhere = true;
          return undefined;
        }
        try {
          await send();
        } catch (error) {
          // Only a failure that proves nothing went out frees the channel
          // for a retry; after a 5xx, a timeout or a dropped connection the
          // message may have been delivered, so the channel stays claimed.
          if (provablyNotSent(error)) {
            await hooks.releaseChannel?.(channel);
          }
          throw error;
        }
        await hooks.onChannelSent?.(channel);
        return channel;
      })
    );
    const sent = results
      .filter((result) => result.status === 'fulfilled')
      .map(
        (result) =>
          (result as PromiseFulfilledResult<ReminderChannel | undefined>).value
      )
      .filter((channel): channel is ReminderChannel => channel !== undefined);
    const failures = results
      .filter((result) => result.status === 'rejected')
      .map((result) => (result as PromiseRejectedResult).reason);
    // One channel reaching the patient is a sent reminder. None is a failed
    // job: retried only when a channel failed for a transient reason (a
    // network error, timeout, 429 or 5xx); a refusal is not retried.
    if (sent.length === 0 && !alreadySent && !claimedElsewhere) {
      if (!failures.some(isRetryable))
        throw new PermanentJobError(
          `Reminder for visit ${job.visitId} was refused by every channel`
        );
      throw new ReminderChannelsFailedError(
        `Reminder for visit ${job.visitId} could not be sent: ${failures
          .map((failure) =>
            failure instanceof Error ? failure.message : 'failed'
          )
          .join('; ')}`,
        failures
      );
    }

    await hooks.onSent?.();
    await this.visits.markReminderSent(target);
    const emailSent = sent.includes('email') || job.emailSentAt != null;
    const smsSent = sent.includes('sms') || job.smsSentAt != null;
    recordBusinessEvent(this.openTelemetryCollector, 'reminder_sent', {
      email: emailSent,
      sms: smsSent
    });
    this.openTelemetryCollector.info('Reminder sent', {
      visitRef: recordRef(job.visitId),
      email: emailSent,
      sms: smsSent
    });
    return 'sent';
  };
}
