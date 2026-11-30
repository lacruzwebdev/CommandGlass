import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { githubArgs, repository, requireSuccessfulChecks } from '../github.mjs';
import { desktopReadiness } from '../desktop-readiness.mjs';

test('GitHub operations select the fork even if gh default points elsewhere', () => {
  assert.deepEqual(githubArgs(['issue', 'list']), ['issue', 'list', '--repo', repository]);
  assert.deepEqual(githubArgs(['repo', 'view', '--json', 'nameWithOwner']), ['repo', 'view', repository, '--json', 'nameWithOwner']);
  assert.deepEqual(githubArgs(['api', `repos/${repository}/issues/37`]), ['api', `repos/${repository}/issues/37`]);
});

test('reject alternate destinations and API mutations bypassing the closure gate', () => {
  for (const args of [
    ['issue', 'list', '--repo=elsewhere/repo'], ['issue', 'list', '-Relsewhere/repo'],
    ['issue', 'view', 'https://github.com/elsewhere/repo/issues/1'],
    ['api', 'repos/elsewhere/repo/issues'], ['api', `repos/${repository}/../other`],
    ['api', `repos/${repository}/issues/1`, '-X', 'PATCH'],
    ['api', `repos/${repository}/issues/1`, '--method', 'GET', '-X', 'PATCH'],
    ['api', `repos/${repository}/issues/1`, '-f', 'state=closed'],
    ['api', `repos/${repository}/issues/1`, '--input', 'body.json'],
  ]) assert.throws(() => githubArgs(args));
});

test('closure requires the latest successful Checks for exactly HEAD', () => {
  const runner = result => (command, args) => command === 'git'
    ? args[0] === 'status' ? '' : 'head'
    : JSON.stringify(result);
  for (const result of [
    [], [{ headSha: 'other', status: 'completed', conclusion: 'success' }],
    [{ headSha: 'head', status: 'in_progress', conclusion: null }],
    [{ headSha: 'head', status: 'completed', conclusion: 'failure' }],
  ]) assert.throws(() => requireSuccessfulChecks(runner(result)));
  assert.throws(() => requireSuccessfulChecks(() => ' M file'));
  assert.equal(requireSuccessfulChecks(runner([
    { headSha: 'head', status: 'completed', conclusion: 'success', url: 'checks' },
  ])).url, 'checks');
});

test('verify distinguishes missing, queued, failed and superseded Checks without accepting another SHA', () => {
  function verify(latest, comparison) {
    const initial = 'a'.repeat(40);
    const replacement = 'b'.repeat(40);
    return requireSuccessfulChecks((command, args) => {
      if (command === 'git') return args[0] === 'status' ? '' : initial;
      if (args.includes('--commit')) return JSON.stringify(latest ? [{ headSha: initial, headBranch: 'main', url: 'initial-run', ...latest }] : []);
      if (args.includes('--branch')) return JSON.stringify([{ headSha: replacement, url: 'replacement-run' }]);
      assert.ok(args.includes(`repos/${repository}/compare/${initial}...${replacement}`));
      return comparison;
    });
  }
  assert.throws(() => verify(null), /Sin ejecución/);
  assert.throws(() => verify({ status: 'queued' }), /pendiente.*queued/);
  assert.throws(() => verify({ status: 'completed', conclusion: 'failure' }), /sin éxito.*failure/);
  const cancelled = { status: 'completed', conclusion: 'cancelled' };
  assert.throws(() => verify(cancelled, 'ahead'), /cancelado.*sucesora.*replacement-run/);
  assert.throws(() => verify(cancelled, 'diverged'), error => /cancelado/.test(error.message) && !error.message.includes('sucesora'));
});

test('pre-push hook permits fork and rejects another target without contacting any remote', () => {
  const invoke = url => spawnSync('git', [
    '-c', `core.hooksPath=${resolve('.githooks')}`, 'hook', 'run', 'pre-push', '--', 'origin', url,
  ], { encoding: 'utf8' });
  assert.equal(invoke('git@github.com:lacruzwebdev/CommandGlass.git').status, 0);
  const rejected = invoke('https://github.com/elsewhere/project.git');
  assert.equal(rejected.status, 1);
  assert.match(rejected.stderr, /Push bloqueado/);
});

test('hook installer preserves an existing user hook', () => {
  const root = mkdtempSync(join(tmpdir(), 'cg-hooks-'));
  try {
    assert.equal(spawnSync('git', ['init', '-q'], { cwd: root }).status, 0);
    const target = join(root, '.git', 'hooks', 'pre-push');
    writeFileSync(target, '#!/bin/sh\necho user-hook\n');
    const result = spawnSync(process.execPath, [resolve('scripts/install-hooks.mjs')], { cwd: root, encoding: 'utf8' });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Ya existe/);
    assert.equal(readFileSync(target, 'utf8'), '#!/bin/sh\necho user-hook\n');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('reference registration preserves source bytes and records their digest', () => {
  const root = mkdtempSync(join(tmpdir(), 'cg-reference-'));
  try {
    const image = resolve('docs/evidence/mfd-37/integrated-Anvil-2560x720.png');
    const result = spawnSync(process.execPath, [resolve('scripts/register-reference.mjs'), 'test-reference', image], { cwd: root, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const directory = join(root, 'docs/references/test-reference');
    const manifest = JSON.parse(readFileSync(join(directory, 'reference.json'), 'utf8'));
    assert.match(manifest.sha256, /^[a-f0-9]{64}$/);
    assert.deepEqual(readFileSync(join(directory, manifest.image)), readFileSync(image));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('readiness distinguishes missing dependencies, explicit data and broken junctions', () => {
  const root = mkdtempSync(join(tmpdir(), 'cg-readiness-'));
  try {
    assert.equal(desktopReadiness(root).ready, false);
    for (const dir of ['node_modules/esbuild', 'node_modules/electron', 'client/node_modules/vite']) {
      mkdirSync(join(root, dir), { recursive: true });
      writeFileSync(join(root, dir, 'package.json'), '{}');
    }
    mkdirSync(join(root, 'shared'));
    symlinkSync(join(root, 'shared'), join(root, 'data'), process.platform === 'win32' ? 'junction' : 'dir');
    assert.equal(desktopReadiness(root).ready, true);
    assert.equal(desktopReadiness(root, 'PTU').ready, false);
    rmSync(join(root, 'shared'), { recursive: true });
    assert.equal(desktopReadiness(root).ready, false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
