#!/usr/bin/env node
// Applies src/modules/monitoring/alerts.json to one environment: creates the
// notifier (email and/or Slack, from ALERT_EMAIL / ALERT_SLACK_WEBHOOK_URL)
// when there is none, then every rule that is not there yet, routed to it.
// Safe to repeat.
//
//   ALERT_EMAIL=oncall@clinic.example node scripts/apply-alerts.mjs --env production [--account <name>] [--dry-run]
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const config = JSON.parse(
  readFileSync(path.join(root, 'src/modules/monitoring/alerts.json'), 'utf8')
);

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};
const env = option('--env');
const account = option('--account') ?? process.env.FORKLAUNCH_ACCOUNT;
const dryRun = args.includes('--dry-run');
if (!env) {
  console.error('Usage: node scripts/apply-alerts.mjs --env <environment> [--account <name>] [--dry-run]');
  process.exit(2);
}

const cli = (...command) => {
  const full = [...command, ...(account ? ['--account', account] : []), '--path', root];
  if (dryRun && ['create'].includes(command[1])) {
    console.log(`[dry run] forklaunch ${full.join(' ')}`);
    return '{}';
  }
  return execFileSync('forklaunch', full, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
};
const json = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return [];
  }
};
const list = (value) => (Array.isArray(value) ? value : value?.items ?? value?.data ?? []);

const email = process.env[config.notifier.emailFrom];
const slack = process.env[config.notifier.slackWebhookFrom];
if (!email && !slack) {
  console.error(
    `Set ${config.notifier.emailFrom} and/or ${config.notifier.slackWebhookFrom}: alerts must reach a person.`
  );
  process.exit(2);
}

let notifier = list(json(cli('notifiers', '--json')))[0];
if (!notifier) {
  notifier = json(
    cli(
      'notifiers',
      'create',
      ...(email ? ['--email', email] : []),
      ...(slack ? ['--slack-webhook', slack] : []),
      '--json'
    )
  );
}

const existing = list(json(cli('alerts', '--env', env, '--json')));
const same = (rule) =>
  existing.some(
    (live) =>
      live.metricName === rule.metric &&
      String(live.operator).toUpperCase() === rule.operator &&
      Number(live.value) === rule.value &&
      live.windowSize === rule.window
  );

for (const rule of config.rules) {
  if (rule.environments && !rule.environments.includes(env)) continue;
  if (same(rule)) {
    console.log(`= ${rule.id}`);
    continue;
  }
  cli(
    'alerts',
    'create',
    '--env', env,
    '--metric', rule.metric,
    '--operator', rule.operator,
    '--value', String(rule.value),
    '--window', rule.window,
    '--severity', rule.severity,
    ...(notifier?.id ? ['--notifier', notifier.id] : []),
    '--json'
  );
  console.log(`+ ${rule.id}`);
}
