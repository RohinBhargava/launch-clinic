#!/usr/bin/env node
// Checks a commit message (a file path, or the text with --text) against the
// convention in CONTRIBUTING.md. Used by the commit-msg hook and, for pull
// request titles, by .github/workflows/pr-title.yml.
import { readFileSync } from 'node:fs';

const MAX_SUBJECT = 100;

export function problems(message) {
  const lines = message
    .split('\n')
    .filter((line) => !line.startsWith('#'));
  const subject = (lines[0] ?? '').trimEnd();
  const found = [];
  if (/^(fixup|squash|amend)! /.test(subject)) return found;
  if (/^Merge /.test(subject) || /^Revert "/.test(subject)) return found;
  if (subject.length === 0) found.push('the subject line is empty');
  if (subject.length > MAX_SUBJECT)
    found.push(`the subject line is ${subject.length} characters (at most ${MAX_SUBJECT})`);
  if (subject && !/^[A-Z0-9]/.test(subject))
    found.push('the subject line starts with a capital letter (or a digit)');
  if (/[.!]$/.test(subject)) found.push('the subject line does not end with a period');
  if (/^(Added|Adds|Fixed|Fixes|Updated|Updates|Changed|Changes|Removed|Removes)\b/.test(subject))
    found.push('the subject line is imperative ("Add", not "Added" or "Adds")');
  if (lines.length > 1 && lines[1].trim() !== '')
    found.push('a blank line separates the subject from the body');
  return found;
}

const [arg, value] = process.argv.slice(2);
if (arg) {
  const message = arg === '--text' ? value ?? '' : readFileSync(arg, 'utf8');
  const found = problems(message);
  if (found.length > 0) {
    console.error('Commit message does not follow the convention (CONTRIBUTING.md):');
    for (const problem of found) console.error(`  - ${problem}`);
    process.exit(1);
  }
}
