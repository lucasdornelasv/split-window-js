#!/usr/bin/env node
/**
 * Publishes every package of the monorepo to npm, in dependency order (core first).
 * Expects the packages to be built (`npm run build:core && npm run build:engines &&
 * npm run build:angular`). The Angular package is published from its ng-packagr output.
 * Versions already on npm are skipped, so a failed release can be run again.
 *
 *   npm run release -- --dry-run        (inspect package contents without publishing)
 *   npm run release -- --check          (validate the GitHub tag before building)
 *   npm run release                     (publish in the tagged GitHub Actions run)
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dirs = [
  'packages/core',
  'packages/css-animation',
  'packages/keyframes-animation',
  'packages/angular/dist',
];
const args = process.argv.slice(2);
const checkOnly = args[0] === '--check';
const dryRun = args[0] === '--dry-run';
const readManifest = (dir) => JSON.parse(readFileSync(resolve(root, dir, 'package.json'), 'utf8'));
const npm = (argv, options = {}) =>
  execFileSync('npm', argv, { encoding: 'utf8', shell: process.platform === 'win32', ...options });

function fail(message) {
  console.error(message);
  process.exit(1);
}

function readReleaseTag() {
  const { GITHUB_ACTIONS, GITHUB_EVENT_NAME, GITHUB_REF_TYPE, GITHUB_REF_NAME } = process.env;
  if (GITHUB_ACTIONS !== 'true' || GITHUB_EVENT_NAME !== 'push' || GITHUB_REF_TYPE !== 'tag') {
    fail('A publicação exige o push de uma tag de release no GitHub Actions.');
  }
  const match = /^v((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(-beta\.(?:0|[1-9]\d*))?)$/.exec(
    GITHUB_REF_NAME ?? '',
  );
  if (!match) fail(`Tag de release inválida: ${GITHUB_REF_NAME}. Use vX.Y.Z ou vX.Y.Z-beta.N.`);
  return { version: match[1], distTag: match[2] ? 'next' : 'latest' };
}

const published = (name, version) => {
  try {
    return npm(['view', `${name}@${version}`, 'version'], { stdio: 'pipe' }).trim() === version;
  } catch (error) {
    if (/\bE404\b/.test(error.stderr ?? '')) return false;
    throw error;
  }
};

if (args.length > 1 || (args.length && !checkOnly && !dryRun)) {
  fail('Uso: npm run release -- [--check | --dry-run]');
}

const monorepo = readManifest('.');
const release = dryRun ? { version: monorepo.version } : readReleaseTag();
for (const dir of ['.', ...monorepo.workspaces]) {
  const { name, version } = readManifest(dir);
  if (version !== release.version) {
    fail(`${name} está na versão ${version}. A versão esperada é ${release.version}.`);
  }
}
if (checkOnly) {
  console.log(`Tag validada: v${release.version} → ${release.distTag}.`);
  process.exit(0);
}
if (!dryRun && !process.env.ACTIONS_ID_TOKEN_REQUEST_URL) {
  fail('A publicação exige Trusted Publishing (permissão id-token: write).');
}

const packages = dirs.map((dir) => {
  const cwd = resolve(root, dir);
  if (!existsSync(resolve(cwd, 'package.json'))) {
    fail(`${dir} não existe. Rode npm run build antes da publicação.`);
  }
  const { name, version } = readManifest(dir);
  if (version !== release.version) {
    fail(`${dir} está na versão ${version}. A versão esperada é ${release.version}.`);
  }
  return { cwd, name, version };
});

for (const { cwd, name, version } of packages) {
  if (dryRun) {
    npm(['pack', '--dry-run'], { cwd, stdio: 'inherit' });
    continue;
  }
  if (published(name, version)) {
    console.log(`${name}@${version} já está no npm, pulando.`);
    continue;
  }
  console.log(`Publicando ${name}@${version}...`);
  npm(['publish', '--access', 'public', '--tag', release.distTag, '--provenance'], {
    cwd,
    stdio: 'inherit',
  });
}
