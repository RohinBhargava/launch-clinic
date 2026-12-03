import { isEmailAddress } from '@forklaunch/core/http';
import { reminderEmail } from './reminderMessage.util';

// A demo sandbox visitor can have a visit's reminder emailed to their own
// inbox (up to SANDBOX_OWN_EMAIL_LIMIT per sandbox, see core/demo). It is the
// only mail the public demo sends to a real person, so nothing in it comes
// from what a visitor can type: a visitor can rename the clinic and the
// patients, and those names would otherwise let anyone send their own words
// to any inbox. The clinic name and greeting are fixed; only the day and time
// come from the visit. It never says why the visit is happening.

/** The clinic name every own-inbox reminder uses, whatever the sandbox's clinic is called. */
export const SANDBOX_REMINDER_CLINIC_NAME = 'Launch Clinic (demo)';

/** Tag on the gateway send, echoed on delivery events. */
export const SANDBOX_OWN_EMAIL_KIND = 'demo-own-email';

const FOOTER =
  'You got this email because someone typed this address into the Launch Clinic demo. The visit is made up, and you do not need to do anything.';

export function sandboxOwnEmailReminder(when: {
  scheduledAt: Date;
  timezone: string;
}): { subject: string; text: string } {
  const message = reminderEmail({
    clinicName: SANDBOX_REMINDER_CLINIC_NAME,
    firstName: 'there',
    scheduledAt: when.scheduledAt,
    // The clinic's time zone is checked when it is saved; a bad one would
    // only change the time shown, so fall back to UTC rather than fail.
    timezone: validTimeZone(when.timezone) ? when.timezone : 'UTC'
  });
  // The visit is made up, so the usual "contact the clinic" line would only
  // contradict the footer.
  const text = message.text.replace(/\n\nIf you need to change it, please contact the clinic\.$/, '');
  return { subject: message.subject, text: `${text}\n\n${FOOTER}` };
}

function validTimeZone(timezone: string): boolean {
  try {
    return Boolean(
      new Intl.DateTimeFormat('en-US', { timeZone: timezone }).resolvedOptions()
    );
  } catch {
    return false;
  }
}

/**
 * The one address a visitor typed, trimmed, or undefined when it is not a
 * plain mailbox address (`name@domain.tld`): no lists, no display names, no
 * line breaks.
 */
export function ownEmailAddress(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const address = value.trim();
  if (address.length === 0 || address.length > 254) return undefined;
  return isEmailAddress(address) ? address : undefined;
}
