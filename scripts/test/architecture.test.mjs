import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

const checker = resolve('scripts/check-architecture.mjs');
function check(t, files) {
  const root = mkdtempSync(join(tmpdir(), 'architecture-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [file, source] of Object.entries(files)) {
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, source);
  }
  return spawnSync(process.execPath, [checker, root], { encoding: 'utf8' });
}

test('architecture CLI rejects technology imports in capability rules', (t) => {
  const result = check(t, { 'modules/balance/index.ts': "import { DatabaseSync } from 'node:sqlite';" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /forbidden dependency.*node:sqlite/);
});

test('architecture CLI rejects consumers reaching through public boundaries, including type imports', (t) => {
  const result = check(t, {
    'modules/balance/service.ts': 'export type Secret = number;',
    'client/src/consumer.ts': "import type { Secret } from '../../modules/balance/service.ts';",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /private module access/);
});

test('architecture CLI rejects cycles even through dynamic imports and re-exports', (t) => {
  const result = check(t, {
    'modules/a/index.ts': "export * from '../b/index.ts';",
    'modules/b/index.ts': "export const a = () => import('../a/index.ts');",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /dependency cycle/);
});

test('architecture CLI requires explicit legacy inventory for unmigrated runtime code', (t) => {
  const result = check(t, { 'server/src/unclassified.ts': 'export const value = 1;' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /unclassified runtime source/);
});

test('architecture CLI accepts public capability dependencies and technology in adapters', (t) => {
  const result = check(t, {
    'modules/balance/index.ts': "export { amount } from './service.ts';",
    'modules/balance/service.ts': 'export const amount = 0;',
    'server/src/adapters/balance/sqlite.ts': "import 'node:sqlite'; import { amount } from '../../../../modules/balance/index.ts';",
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Architecture OK/);
});

test('architecture CLI rejects capability cycles even when the file graph is acyclic', (t) => {
  const result = check(t, {
    'modules/a/index.ts': 'export const a = 1;',
    'modules/a/use.ts': "import { b } from '../b/index.ts';",
    'modules/b/index.ts': 'export const b = 2;',
    'modules/b/use.ts': "import { a } from '../a/index.ts';",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /capability cycle/);
});

test('architecture CLI rejects technology hidden in TypeScript import types', (t) => {
  const result = check(t, {
    'modules/balance/index.ts': "export type Database = import('node:sqlite').DatabaseSync;",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /forbidden dependency.*node:sqlite/);
});

test('migrated presentation cannot bypass the restricted bridge to import Electron or the server', (t) => {
  const result = check(t, {
    'client/src/application.ts': "import 'electron'; import '../../server/src/main.ts';",
    'server/src/main.ts': '',
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /presentation transport bypass.*electron/);
  assert.match(result.stderr, /presentation transport bypass.*server/);
});
