// A failure a route answers with a status and a plain message.
export type ClinicErrorStatus = 400 | 404 | 409 | 502;

export class ClinicError extends Error {
  readonly name = 'ClinicError';
  constructor(
    readonly status: ClinicErrorStatus,
    message: string
  ) {
    super(message);
  }
}

export function parseDateTime(value: string, field: string): Date {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime()))
    throw new ClinicError(400, `${field} must be an ISO 8601 date and time.`);
  return parsed;
}
