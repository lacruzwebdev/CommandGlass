import assert from 'node:assert/strict';
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createHistory } from '../src/adapters/history.ts';
import { Store } from '../src/store/db.ts';
import { SessionIngestor } from '../src/ingest/session.ts';
import { importBackups } from '../src/ingest/importer.ts';

const line = (name: string) => `<2026-11-28T12:00:01.000Z> [Notice] <SHUDEvent_OnNotification> Added notification "Received Blueprint: ${name}: " [1] to queue. New queue size: 1, MissionId: [], ObjectiveId: [] [Team_CoreGameplayFeatures][Missions][Comms]\n`;

test('History queries imported and resumed log progress without duplicating a session or events', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cg-history-'));
  const path = join(dir, 'Game Build(10000055) 28 Nov 26 (12 00 00).log');
  const db = join(dir, 'history.db');
  let store = new Store(db);
  try {
    writeFileSync(path, line('Alpha'));
    assert.equal(importBackups(store, dir).events, 1);
    let history = createHistory(store, () => null);
    const session = history.sessions()[0]!;
    assert.equal(history.overview().events, 1);
    assert.deepEqual(history.events({ session: 'current' }), []);
    store.close();
    store = new Store(db);
    appendFileSync(path, line('Beta'));
    const live = new SessionIngestor(store, session.key);
    assert.equal(live.readFrom(path).length, 1);
    history = createHistory(store, () => live.sessionId);
    assert.equal(importBackups(store, dir).events, 0);
    assert.equal(history.sessions().length, 1);
    assert.equal(history.overview().events, 2);
    const newest = history.events({ session: 'current', limit: 1 });
    assert.match(newest[0]!.summary, /Beta/);
    assert.match(history.events({ beforeId: newest[0]!.id })[0]!.summary, /Alpha/);
    assert.equal(history.events({ search: 'Alpha', categories: ['economy'], minImportance: 1 }).length, 1);
    assert.equal(history.events({ search: 'missing' }).length, 0);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
