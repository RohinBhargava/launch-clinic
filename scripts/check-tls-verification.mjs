#!/usr/bin/env node
// Fails when any source, configuration or container file turns off TLS
// certificate verification: NODE_TLS_REJECT_UNAUTHORIZED=0,
// `rejectUnauthorized: false`, reqwest's danger_accept_invalid_certs, curl -k.
// Run in CI by .github/workflows/dependencies.yml; `pnpm check:tls` locally.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', 'dist', 'lib', 'website', '.dev', 'coverage']);
const SCANNED = /\.(ts|tsx|js|mjs|cjs|rs|ya?ml|toml|json|sh|env\.example)$|^Dockerfile/;

export const DISABLED_VERIFICATION = [
  /NODE_TLS_REJECT_UNAUTHORIZED\s*[=:]\s*['"]?0/,
  /rejectUnauthorized\s*:\s*false/,
  /danger_accept_invalid_(certs|hostnames)\s*\(\s*true/,
  /\bcurl\b[^\n]*\s(-k|--insecure)\b/,
  /sslmode=(disable|allow|prefer)\b/
];

/** Lines in `text` that turn certificate verification off. */
export function findings(text) {
  return text
    .split('\n')
    .map((line, index) => ({ line: index + 1, text: line.trim() }))
    .filter(({ text: line }) => !line.startsWith('//') && !line.startsWith('#'))
    .filter(({ text: line }) => DISABLED_VERIFICATION.some((pattern) => pattern.test(line)));
}

function files(dir, found = []) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) files(full, found);
    else if (SCANNED.test(entry) && full !== new URL(import.meta.url).pathname) found.push(full);
  }
  return found;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  let count = 0;
  for (const file of files(root)) {
    for (const finding of findings(readFileSync(file, 'utf8'))) {
      count += 1;
      console.error(`${path.relative(root, file)}:${finding.line}: ${finding.text}`);
    }
  }
  if (count > 0) {
    console.error(`\nTLS certificate verification is turned off in ${count} place(s).`);
    process.exit(1);
  }
  console.log('TLS certificate verification is on everywhere it is configured.');
}
