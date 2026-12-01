#!/usr/bin/env node
// Fails when two package.json files in the repository declare different
// versions of the same library, so every service and the web app run the
// same version of what they share. Packages the ForkLaunch build generates
// (SDKs and event packages under src/modules/*/sdk and */events) are
// excluded: the framework writes their manifests.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SKIP_DIRS = new Set(['node_modules', '.git', 'target', 'dist', 'lib', 'website', '.dev']);
const GENERATED = /\/src\/modules\/[^/]+\/(sdk|events)\//;

function manifests(dir, found = []) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) manifests(full, found);
    else if (entry === 'package.json' && !GENERATED.test(full)) found.push(full);
  }
  return found;
}

const declared = new Map();
for (const file of manifests(root)) {
  const pkg = JSON.parse(readFileSync(file, 'utf8'));
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    for (const [name, spec] of Object.entries(pkg[field] ?? {})) {
      if (spec.startsWith('workspace:') || spec.startsWith('file:') || spec.startsWith('link:')) continue;
      const version = spec.replace(/^[\^~]/, '');
      if (!declared.has(name)) declared.set(name, new Map());
      const versions = declared.get(name);
      if (!versions.has(version)) versions.set(version, []);
      versions.get(version).push(path.relative(root, file));
    }
  }
}

let conflicts = 0;
for (const [name, versions] of declared) {
  if (versions.size < 2) continue;
  conflicts += 1;
  console.error(`${name}:`);
  for (const [version, files] of versions) console.error(`  ${version}  ${files.join(', ')}`);
}
if (conflicts > 0) {
  console.error(`\n${conflicts} librar${conflicts === 1 ? 'y is' : 'ies are'} declared at more than one version.`);
  process.exit(1);
}
console.log('Every shared library is declared at one version.');
