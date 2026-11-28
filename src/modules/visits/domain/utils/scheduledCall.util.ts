import { createHmac, timingSafeEqual } from 'node:crypto';

// Checks that a request is one of the platform's scheduled calls
// (`forklaunch app schedule`). The platform signs
// `<timestamp>.<METHOD>.<path>.<name>` with FORKLAUNCH_SCHEDULE_SECRET.
export function isScheduledCall(
  req: {
    method: string;
    originalUrl: string;
    headers: Record<string, string | string[] | undefined>;
  },
  secret: string | undefined
): boolean {
  if (!secret) return false;
  const name = String(req.headers['x-forklaunch-schedule'] ?? '');
  const timestamp = String(
    req.headers['x-forklaunch-schedule-timestamp'] ?? ''
  );
  const given = Buffer.from(
    String(req.headers['x-forklaunch-schedule-signature'] ?? ''),
    'hex'
  );
  if (!name || !(Math.abs(Date.now() / 1000 - Number(timestamp)) <= 300))
    return false;
  const expected = createHmac('sha256', secret)
    .update(`${timestamp}.${req.method}.${req.originalUrl}.${name}`)
    .digest();
  return given.length === expected.length && timingSafeEqual(given, expected);
}
