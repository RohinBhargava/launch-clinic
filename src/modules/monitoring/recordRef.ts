import { createHmac } from 'node:crypto';

/**
 * A stable, keyed pseudonym for a clinical record id, for log lines: repeated
 * lines about the same record group together, but the log never holds the
 * id itself (HMAC-SHA256 with the service's HMAC key, first 16 hex chars).
 */
export function recordRef(
  recordId: string | null | undefined,
  key: string = process.env.HMAC_SECRET_KEY ?? ''
): string | undefined {
  if (!recordId) return undefined;
  return createHmac('sha256', `log-record-ref:${key}`)
    .update(String(recordId))
    .digest('hex')
    .slice(0, 16);
}
