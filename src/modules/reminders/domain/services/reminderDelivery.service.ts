import {
  type EmailClient,
  OpenTelemetryCollector,
  SmsClient
} from '@forklaunch/core/http';
import { Metrics, recordBusinessEvent } from '@launch-clinic/monitoring';
import type { RemindersEventRecord } from '../types/remindersEventRecord.types';
import { reminderEmail, reminderText } from '../utils/reminderMessage.util';
import type { VisitsClient } from '../utils/visitsClient.util';

export type ReminderDeliveryOutcome = 'sent' | 'skipped';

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
    },
    hooks: { onSent?: () => void } = {}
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
    if (!contact || contact.alreadySent || contact.status !== 'scheduled') {
      this.openTelemetryCollector.info('Reminder skipped', {
        visitId: job.visitId
      });
      return 'skipped';
    }

    const when = {
      clinicName: contact.clinicName,
      scheduledAt: new Date(contact.scheduledAt),
      timezone: contact.timezone
    };
    const message = reminderEmail({ ...when, firstName: contact.firstName });
    const results = await Promise.allSettled([
      this.email().send({
        to: contact.email,
        subject: message.subject,
        text: message.text,
        tags: { kind: 'visit-reminder' }
      }),
      this.sms.send({
        to: contact.phone,
        // No name in a text: only when and where.
        body: reminderText(when),
        purpose: 'transactional'
      })
    ]);
    const failures = results.filter((result) => result.status === 'rejected');
    // One channel reaching the patient is a sent reminder; none is a failed
    // job, which the worker retries.
    if (failures.length === results.length)
      throw new Error(
        `Reminder for visit ${job.visitId} could not be sent: ${failures
          .map((failure) =>
            failure.reason instanceof Error ? failure.reason.message : 'failed'
          )
          .join('; ')}`
      );

    hooks.onSent?.();
    await this.visits.markReminderSent(target);
    recordBusinessEvent(this.openTelemetryCollector, 'reminder_sent', {
      email: results[0].status === 'fulfilled',
      sms: results[1].status === 'fulfilled'
    });
    this.openTelemetryCollector.info('Reminder sent', {
      visitId: job.visitId,
      email: results[0].status === 'fulfilled',
      sms: results[1].status === 'fulfilled'
    });
    return 'sent';
  };
}
