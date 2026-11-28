// What a reminder may say. The email greets the patient by first name and
// gives the time and the clinic. The text gives only the time and the clinic:
// nothing that identifies the patient goes in a text, because carriers store
// texts and lock screens show them. Neither ever says why the visit is
// happening.
type When = { clinicName: string; scheduledAt: Date; timezone: string };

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
    subject: `Your upcoming visit at ${input.clinicName}`,
    text: `Hi ${input.firstName},\n\nThis is a reminder of your visit at ${input.clinicName} on ${formatWhen(input)}.\n\nIf you need to change it, please contact the clinic.`
  };
}

export function reminderText(input: When): string {
  return `${input.clinicName}: a reminder of your visit on ${formatWhen(input)}. Reply STOP to opt out.`;
}

export function firstNameOf(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? '';
}
