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

test('new renderer files and shared contracts cannot smuggle native dependencies through helpers', (t) => {
  const result = check(t, {
    'client/src/widget.ts': "import '../../shared/widget.js'; import 'fs/promises';",
    'shared/widget.ts': "export * from '../server/src/store/db.ts';",
    'server/src/store/db.ts': "import 'node:sqlite';",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /presentation transport bypass.*fs\/promises/);
  assert.match(result.stderr, /shared.*forbidden dependency.*store\/db/);
});

test('runtime cycles include TypeScript targets referenced by JavaScript specifiers', t => {
  const result = check(t, {
    'desktop/first.ts': "export * from './second.js';",
    'desktop/second.ts': "import './first.js';",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /dependency cycle/);
});

test('worker rules and bootstrap adapters cannot pull in persistence and presentation respectively', t => {
  const result = check(t, {
    'server/src/parser/project.ts': "import '../store/db.ts';",
    'server/src/store/db.ts': "import 'node:sqlite';",
    'server/src/adapters/live.ts': "import 'electron';",
    'server/src/unclassified/helper.ts': "import 'react';",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /parser\/project.ts: forbidden dependency.*store\/db/);
  assert.match(result.stderr, /adapters\/live.ts: forbidden dependency electron/);
  assert.match(result.stderr, /unclassified runtime source/);
});

test('renderer and capability code cannot reintroduce the application HTTP transport via browser globals', t => {
  const result = check(t, {
    'client/src/fallback.ts': "export const reconnect = () => new EventSource('/api/stream');",
    'modules/trade/market.ts': "export const prices = () => globalThis.fetch('/api/trade');",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /fallback.ts: forbidden transport EventSource/);
  assert.match(result.stderr, /market.ts: forbidden transport fetch/);
});

test('desktop cannot load SQLite/ingestion through a worker adapter or its native interface', t => {
  const result = check(t, {
    'desktop/main.ts': "import '../server/src/adapters/application.ts'; import '../server/src/native/index.ts';",
    'server/src/adapters/application.ts': '',
    'server/src/native/index.ts': "export * from '../store/db.ts';",
    'server/src/store/db.ts': "import 'node:sqlite';",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /desktop\/main.ts: private worker access/);
  assert.match(result.stderr, /native\/index.ts: forbidden native dependency.*store\/db/);
});

test('capabilities cannot evade technology rules via a loose modules-root helper', t => {
  const result = check(t, {
    'modules/trade/index.ts': "import '../helper.ts';",
    'modules/helper.ts': "import 'node:sqlite';",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /modules\/helper.ts: unclassified runtime source/);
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
