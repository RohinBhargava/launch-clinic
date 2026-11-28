#!/usr/bin/env node
// Does locally what the platform's schedule does once the app is deployed
// (`forklaunch app schedule ... --set reminder-sweep --call /internal/reminders/sweep`):
// calls the visits service's sweep route with the platform's signature. The
// sweep queues a reminder for every visit in the next 24 hours that has not had
// one; the reminders worker then sends them.
//
// Run by ./dev.sh sweep, or directly: node scripts/scheduled-sweep.mjs

import { createHmac } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function fromEnvFile(name) {
  const path = resolve(root, '.env');
  if (!existsSync(path)) return undefined;
  const line = readFileSync(path, 'utf8')
    .split('\n')
    .find((entry) => entry.startsWith(`${name}=`));
  return line?.slice(name.length + 1).replace(/^"(.*)"$/, '$1');
}

const secret =
  process.env.FORKLAUNCH_SCHEDULE_SECRET ||
  fromEnvFile('FORKLAUNCH_SCHEDULE_SECRET');
if (!secret) {
  console.error(
    'FORKLAUNCH_SCHEDULE_SECRET is not set. ./dev.sh writes one to .env.'
  );
  process.exit(1);
}

const visitsUrl = process.env.SEED_VISITS_URL || 'http://localhost:8003';
const name = 'reminder-sweep';
const method = 'POST';
const path = '/internal/reminders/sweep';
const timestamp = String(Math.floor(Date.now() / 1000));
// The platform signs `<timestamp>.<METHOD>.<path>.<name>` (see the deploy-mode skill).
const signature = createHmac('sha256', secret)
  .update(`${timestamp}.${method}.${path}.${name}`)
  .digest('hex');

const response = await fetch(`${visitsUrl}${path}`, {
  method,
  headers: {
    'x-forklaunch-schedule': name,
    'x-forklaunch-schedule-timestamp': timestamp,
    'x-forklaunch-schedule-signature': signature
  }
});
const text = await response.text();
if (!response.ok) {
  console.error(`The sweep answered ${response.status}: ${text}`);
  process.exit(1);
}
console.log(`Sweep done: ${text}`);
