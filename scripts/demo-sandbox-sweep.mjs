#!/usr/bin/env node
// Runs the demo sandbox sweep now, as the platform's schedule does every ten
// minutes once deployed (`forklaunch app schedule ... --set sandbox-sweep
// --call /internal/demo-sandbox/sweep`): ends every sandbox whose time is up
// and deletes the ended ones in every service.
//
//   Local (./dev.sh sandbox-sweep):  signed like the platform, with FORKLAUNCH_SCHEDULE_SECRET from .env
//   Deployed:  DEMO_SEED_SECRET=... node scripts/demo-sandbox-sweep.mjs --url https://<visits address>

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
const urlAt = args.indexOf('--url');
const explicitUrl = urlAt >= 0 ? args[urlAt + 1] : process.env.SEED_VISITS_URL;
const visitsUrl = (explicitUrl || 'http://localhost:8003').replace(/\/+$/, '');

// Locally the platform's own schedule secret is in .env. Against a deployed
// copy a person signs with DEMO_SEED_SECRET (x-demo-seed* headers), because
// the platform's router drops x-forklaunch-schedule* headers from outside.
const byHand = Boolean(explicitUrl) || Boolean(process.env.DEMO_SEED_SECRET);
const secret = byHand
  ? process.env.DEMO_SEED_SECRET
  : process.env.FORKLAUNCH_SCHEDULE_SECRET ||
    fromEnvFile('FORKLAUNCH_SCHEDULE_SECRET');
if (!secret) {
  console.error(
    byHand
      ? 'Set DEMO_SEED_SECRET to the value the visits service was given.'
      : 'FORKLAUNCH_SCHEDULE_SECRET is not set. ./dev.sh writes one to .env.'
  );
  process.exit(1);
}

const name = 'sandbox-sweep';
const method = 'POST';
const path = '/internal/demo-sandbox/sweep';
const timestamp = String(Math.floor(Date.now() / 1000));
// `<timestamp>.<METHOD>.<path>.<name>`, as the platform signs a scheduled call.
const signature = createHmac('sha256', secret)
  .update(`${timestamp}.${method}.${path}.${name}`)
  .digest('hex');
const prefix = byHand ? 'x-demo-seed' : 'x-forklaunch-schedule';

let response;
try {
  response = await fetch(`${visitsUrl}${path}`, {
    method,
    headers: {
      [prefix]: name,
      [`${prefix}-timestamp`]: timestamp,
      [`${prefix}-signature`]: signature
    }
  });
} catch (error) {
  console.error(`Could not reach ${visitsUrl}: ${error.message}`);
  process.exit(1);
}
const text = await response.text();
if (!response.ok) {
  console.error(`The sweep answered ${response.status}: ${text}`);
  process.exit(1);
}
const result = JSON.parse(text);
console.log(
  `Sandboxes due: ${result.due}, deleted: ${result.purged}, rows deleted: ${result.rows}` +
    (result.failed.length
      ? `\nNot finished (tried again next sweep):\n${result.failed.map((failure) => `  ${failure.sandboxId}: ${failure.error}`).join('\n')}`
      : '')
);
