// What a reminder may say: that there is an appointment, and when. Nothing
// about the patient's health: not why, not with whom, and not which clinic
// (the clinic's name can say what kind of care it gives). The email greets
// the patient by first name; the text does not name the patient at all,
// because carriers store texts and lock screens show them.
type When = { scheduledAt: Date; timezone: string };

function formatWhen({ scheduledAt, timezone }: When): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: timezone,
    timeZoneName: 'short'
  }).format(scheduledAt);
}

export function reminderEmail(
  input: When & { firstName: string }
): { subject: string; text: string } {
  return {
    subject: 'Appointment reminder',
    text: `Hi ${input.firstName},\n\nThis is a reminder of your appointment on ${formatWhen(input)}.\n\nIf you need to change it, please call your clinic.`
  };
}

export function reminderText(input: When): string {
  return `Reminder: you have an appointment on ${formatWhen(input)}. Reply STOP to opt out.`;
}
