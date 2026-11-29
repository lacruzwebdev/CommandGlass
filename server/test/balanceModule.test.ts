import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { GameBalance } from '../../modules/balance/index.ts';
import { sqliteBalance } from '../src/adapters/balance/sqlite.ts';
import { Store } from '../src/store/db.ts';

test('public Balance preserves zero, expires at three seconds, and recovers persisted readings as stale', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'balance-module-'));
  let store = new Store(join(dir, 'test.db'));
  t.after(() => { store.close(); rmSync(dir, { recursive: true, force: true }); });
  let now = Date.parse('2026-11-28T12:00:00Z');
  const open = () => new GameBalance(sqliteBalance(store), () => now, 'C:\\SC\\LIVE');
  let balance = open();
  assert.deepEqual(balance.snapshot(), { amount: null, receivedAt: null, status: 'unavailable' });
  balance.receive(0);
  const zero = { amount: 0, receivedAt: '2026-11-28T12:00:00.000Z', status: 'fresh' };
  assert.deepEqual(balance.snapshot(), zero);
  now += 3000;
  assert.equal(balance.snapshot().status, 'fresh');
  now++;
  assert.deepEqual(balance.snapshot(), { ...zero, status: 'stale' });
  store.close();
  store = new Store(join(dir, 'test.db'));
  balance = open();
  assert.deepEqual(balance.snapshot(), { ...zero, status: 'stale' });
  balance.receive(42);
  assert.equal(balance.snapshot().status, 'fresh');
  balance.disconnect();
  assert.equal(balance.snapshot().status, 'stale');
});

test('public Balance invalidates identity and environment durably, then accepts only new observations', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'balance-context-'));
  let store = new Store(join(dir, 'test.db'));
  t.after(() => { store.close(); rmSync(dir, { recursive: true, force: true }); });
  const open = (gameDir = 'C:\\SC\\LIVE') => new GameBalance(sqliteBalance(store), () => Date.parse('2026-11-28T12:00:00Z'), gameDir);
  let balance = open();
  balance.login({ accountId: '9', name: 'Pilot', geid: '100' });
  balance.observe({ build: '10000001' });
  balance.receive(1234);
  // Missing identity is not evidence of a different player.
  balance.login({});
  assert.equal(balance.snapshot().amount, 1234);
  balance.login({ accountId: '10', name: 'Pilot', geid: '100' });
  assert.equal(balance.snapshot().status, 'unavailable');
  store.close();
  store = new Store(join(dir, 'test.db'));
  balance = open();
  assert.equal(balance.snapshot().status, 'unavailable');
  balance.receive(500);
  balance.observe({ build: '10000002' });
  assert.equal(balance.snapshot().status, 'unavailable');
  balance.receive(600);
  balance = open('c:/sc/live/');
  assert.equal(balance.snapshot().amount, 600);
  balance = open('C:\\SC\\PTU');
  assert.equal(balance.snapshot().status, 'unavailable');
  balance.receive(0);
  for (const invalid of [null, NaN, Infinity, -1, 1.5]) {
    balance.receive(invalid);
    assert.deepEqual(balance.snapshot(), { amount: 0, receivedAt: '2026-11-28T12:00:00.000Z', status: 'stale' });
  }
  balance.receive(700);
  assert.equal(balance.snapshot().status, 'fresh');
});
