import { redactSensitiveText } from '@launch-clinic/monitoring';

/**
 * The parts of an error that are safe to put in a log line: its class, its
 * message and any provider code or HTTP status. Error objects from payment
 * SDKs and HTTP clients also carry the request and response they belong to
 * (headers, bodies, customer details), so the object itself is never logged,
 * and the message and stack go through the shared redaction first.
 */

export function errorFields(error: unknown): {
  errorName: string;
  errorMessage?: string;
  errorStack?: string;
  errorCode?: string;
  errorStatus?: number;
} {
  if (!(error instanceof Error)) {
    return { errorName: typeof error };
  }
  const details = error as Error & {
    code?: unknown;
    type?: unknown;
    status?: unknown;
    statusCode?: unknown;
  };
  const code = details.code ?? details.type;
  const status = details.status ?? details.statusCode;
  return {
    errorName: error.name,
    errorMessage: redactSensitiveText(error.message),
    ...(error.stack ? { errorStack: redactSensitiveText(error.stack) } : {}),
    ...(typeof code === 'string' || typeof code === 'number'
      ? { errorCode: String(code) }
      : {}),
    ...(typeof status === 'number' ? { errorStatus: status } : {})
  };
}
