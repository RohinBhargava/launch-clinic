import { describe, expect, it } from 'vitest';
import {
  reminderEmail,
  reminderText
} from '../domain/utils/reminderMessage.util';

describe('reminder messages carry no health details', () => {
  const when = {
    scheduledAt: new Date('2026-12-10T15:30:00Z'),
    timezone: 'America/Chicago'
  };

  it('the email greets by first name and gives only that there is an appointment, and when', () => {
    const email = reminderEmail({ ...when, firstName: 'Juniper' });
    expect(email.subject).toBe('Appointment reminder');
    expect(email.text).toContain('Hi Juniper');
    expect(email.text).toContain('December 10');
    expect(email.text).not.toMatch(/visit|doctor|therapy|clinician|Maple/i);
  });

  it('the text names neither the patient nor the clinic', () => {
    const text = reminderText(when);
    expect(text).toContain('December 10');
    expect(text).not.toMatch(/Juniper|clinic|visit/i);
  });
});
