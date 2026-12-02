#!/usr/bin/env node
// Installs the ForkLaunch CLI version this application pins
// (`cli_version` in .forklaunch/manifest.toml) on a Linux or macOS runner, as
// `forklaunch` on the PATH. Used by .github/workflows/release.yml.
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const manifest = readFileSync(path.join(root, '.forklaunch/manifest.toml'), 'utf8');
const version = manifest.match(/^cli_version\s*=\s*"([^"]+)"/m)?.[1];
if (!version) {
  console.error('No cli_version in .forklaunch/manifest.toml');
  process.exit(1);
}

const platform = { linux: 'linux', darwin: 'darwin' }[process.platform];
const arch = { x64: 'x86_64', arm64: 'aarch64' }[process.arch];
if (!platform || !arch) {
  console.error(`No ForkLaunch CLI build for ${process.platform}/${process.arch}`);
  process.exit(1);
}

const url = `https://github.com/forklaunch/forklaunch/releases/download/cli-v${version}/forklaunch-${platform}-${arch}`;
const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
if (!response.ok) {
  console.error(`Download failed (${response.status}): ${url}`);
  process.exit(1);
}
const dir = process.env.RUNNER_TEMP
  ? path.join(process.env.RUNNER_TEMP, 'forklaunch-bin')
  : path.join(root, '.forklaunch-bin');
mkdirSync(dir, { recursive: true });
const target = path.join(dir, 'forklaunch');
writeFileSync(target, Buffer.from(await response.arrayBuffer()));
chmodSync(target, 0o755);
if (process.env.GITHUB_PATH) writeFileSync(process.env.GITHUB_PATH, `${dir}\n`, { flag: 'a' });
console.log(`ForkLaunch CLI ${version} installed at ${target}`);
