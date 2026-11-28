#!/usr/bin/env node
// Builds the website (apps/web) and packages it the way ForkLaunch website
// hosting expects a release to carry it: the built public files, and nothing
// else, in `website/` at the top of the application, with a
// `.forklaunch-website.json` marker.
//
//   node scripts/build-website.mjs      (also the last step of `pnpm build` here,
//                                        which `forklaunch release create` runs)
//
// The build is a production build: service addresses are paths on the
// website's own address and VITE_DEMO_LOCKED comes from apps/web/.env.production
// (see apps/web/README.md). `website/` is committed, so a release made from a
// clean checkout carries the website too; this script replaces it.

import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  lstatSync,
  readdirSync,
  rmSync,
  writeFileSync
} from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const web = join(root, 'apps/web');
const output = join(root, 'website');
const MARKER = '.forklaunch-website.json';
// What the platform publishes; anything else makes a deployment refuse the website.
const ALLOWED = new Set(
  'html js css json svg png jpg jpeg webp ico woff woff2 wasm glb gltf avif gif mp4 webm hdr ktx2 txt'
    .split(' ')
    .map((extension) => `.${extension}`)
);

function run(command, args) {
  const result = spawnSync(command, args, { cwd: web, stdio: 'inherit' });
  if (result.status !== 0) {
    console.error(`${command} ${args.join(' ')} failed in apps/web`);
    process.exit(result.status ?? 1);
  }
}

if (!existsSync(join(web, 'node_modules')))
  run('pnpm', ['install', '--frozen-lockfile']);
run('pnpm', ['build']);

rmSync(output, { recursive: true, force: true });
cpSync(join(web, 'dist'), output, { recursive: true });
writeFileSync(join(output, MARKER), '{"version":1}\n');

const problems = [];
let files = 0;
(function check(directory) {
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    const shown = relative(output, path);
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) problems.push(`${shown}: a symbolic link`);
    else if (stat.isDirectory()) {
      if (name.startsWith('.')) problems.push(`${shown}: a hidden folder`);
      else check(path);
    } else if (shown === MARKER) continue;
    else if (name.startsWith('.')) problems.push(`${shown}: a hidden file`);
    else if (!ALLOWED.has(extname(name).toLowerCase()))
      problems.push(`${shown}: a file type website hosting does not publish`);
    else files++;
  }
})(output);
if (!existsSync(join(output, 'index.html'))) problems.push('index.html is missing');
if (problems.length) {
  console.error(`website/ would be refused at deployment:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`website/ is ready: ${files} files and the ${MARKER} marker.`);
