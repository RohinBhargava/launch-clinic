#!/usr/bin/env node
// Starts the demo seed, or the demo reset, on a running copy of Launch Clinic.
//
//   node scripts/demo-seed.mjs            load what is missing (keeps what people added)
//   node scripts/demo-seed.mjs --reset    put the demo back to its clean state
//
// It makes one signed call to the visits service, which does the rest from
// inside the deployment: asks IAM for the demo sign-ins and clinics, writes
// the sample patients and visits, and asks the shop and the coding service for
// their sample data. No database access and no public sign-up are needed, and
// no password leaves this machine: each service reads its own settings.
//
// The call is signed like one of the platform's scheduled calls, with
// DEMO_SEED_SECRET (the same value the visits service was given).
//
//   Local (./dev.sh runs this):  settings come from .env
//   Deployed:  DEMO_SEED_SECRET=... node scripts/demo-seed.mjs --url https://visits.<app address> [--reset]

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

const args = process.argv.slice(2);
const reset = args.includes('--reset');
const urlAt = args.indexOf('--url');
const explicitUrl = urlAt >= 0 ? args[urlAt + 1] : process.env.SEED_VISITS_URL;
const visitsUrl = (explicitUrl || 'http://localhost:8003').replace(/\/+$/, '');

// A deployed copy is only ever signed for with a secret given on purpose.
const secret =
  process.env.DEMO_SEED_SECRET ||
  (explicitUrl ? undefined : fromEnvFile('DEMO_SEED_SECRET'));
if (!secret) {
  console.error(
    explicitUrl
      ? 'Set DEMO_SEED_SECRET to the value the visits service was given.'
      : 'DEMO_SEED_SECRET is not set. ./dev.sh writes one to .env.'
  );
  process.exit(1);
}

const name = reset ? 'demo-reset' : 'demo-seed';
const method = 'POST';
const path = reset ? '/internal/demo/reset' : '/internal/demo/seed';
const timestamp = String(Math.floor(Date.now() / 1000));
// `<timestamp>.<METHOD>.<path>.<name>`, as the platform signs a scheduled call.
const signature = createHmac('sha256', secret)
  .update(`${timestamp}.${method}.${path}.${name}`)
  .digest('hex');

let response;
try {
  response = await fetch(`${visitsUrl}${path}`, {
    method,
    headers: {
      'x-forklaunch-schedule': name,
      'x-forklaunch-schedule-timestamp': timestamp,
      'x-forklaunch-schedule-signature': signature
    }
  });
} catch (error) {
  console.error(`Could not reach ${visitsUrl}: ${error.message}`);
  process.exit(1);
}
const text = await response.text();
let result;
try {
  result = JSON.parse(text);
} catch {
  result = undefined;
}
if (!result?.iam) {
  console.error(
    `The demo ${reset ? 'reset' : 'seed'} answered ${response.status}: ${text.slice(0, 300)}`
  );
  process.exit(1);
}
for (const [label, part] of [
  ['Sign-ins and clinics', result.iam],
  ['Patients and visits', result.visits],
  ['Shop', result.shop],
  ['Diagnosis codes', result.codes]
])
  console.log(
    `    ${label.padEnd(21)} ${part.status}${part.detail ? `: ${part.detail}` : ''}`
  );
if (!result.ok) {
  console.error(
    '    Some of it failed. Every step is safe to repeat: run it again.'
  );
  process.exit(1);
}
