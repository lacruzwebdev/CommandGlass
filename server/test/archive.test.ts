import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../src/store/db.ts';
import { sqliteArchive } from '../src/adapters/archive.ts';
import { nameIndex } from '../../modules/ships/index.ts';
import { setLang } from '../src/i18n.ts';

test('Archive reads historical sessions, latest summary, annual periods and export text from SQLite', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cg-archive-'));
  const store = new Store(join(dir, 'archive.db'));
  try {
    const archive = sqliteArchive(store, { lookup: () => null }, async () => nameIndex([]));
    assert.equal(archive.summary('last'), null);
    store.db.exec(`INSERT INTO sessions(id,key,started_at,ended_at,event_count)
      VALUES(1,'old','2025-01-02T10:00:00Z','2025-01-02T11:30:00Z',2),
      (2,'recent','2026-01-02T10:00:00Z','2026-01-02T10:30:00Z',1);
      INSERT INTO events(session_id,ts,type,category,importance,summary,data) VALUES
      (1,'2025-01-02T10:01:00Z','travel.location','travel',1,'Arrived','{"code":"Stanton2_Area18","name":"Area18"}'),
      (1,'2025-01-02T10:02:00Z','economy.reward','economy',1,'Reward','{"amount":4500}'),
      (2,'2026-01-02T10:02:00Z','economy.reward','economy',1,'Reward','{"amount":100}');`);
    const old = archive.summary(1)!;
    assert.equal(old.summary.minutes, 90);
    assert.equal(old.summary.rewards, 4500);
    assert.match(old.text, /1 h 30 min/);
    assert.match(old.text, /Area18/);
    assert.equal(archive.summary('last')!.summary.id, 2);
    assert.equal(archive.summary(999), null);
    const year = await archive.year(2025);
    assert.deepEqual(year.years, [2026, 2025]);
    assert.equal(year.sessions, 1);
    assert.equal(year.rewards, 4500);
    assert.deepEqual(year.places, [{ name: 'Area18', visits: 1 }]);
    const empty = await archive.year(2024);
    assert.equal(empty.sessions, 0);
    assert.equal(empty.rewards, 0);
    assert.equal(empty.longest, null);
  } finally {
    store.db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Archive preserves saved statistics, enriched names, companions and localized text after reopening historical SQLite', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cg-archive-reopen-'));
  const path = join(dir, 'archive.db');
  let store = new Store(path);
  try {
    store.db.prepare(`INSERT INTO sessions(id,key,started_at,ended_at,event_count,state) VALUES(1,'saved',?,?,7,?)`)
      .run('2025-03-04T10:00:00Z', '2025-03-04T11:00:00Z',
        JSON.stringify({ stats: { deaths: 2, shipsLost: 1, vehiclesDestroyed: 3, qtJumps: 4 } }));
    const insert = store.db.prepare(`INSERT INTO events(session_id,ts,type,category,importance,summary,data) VALUES(1,? ,?,'mission',1,'fixture',?)`);
    for (const [type, data] of [
      ['mission.accepted', { missionId: 'm1', title: 'Supply Run' }],
      ['mission.completed', { missionId: 'm1', title: 'Supply Run' }],
      ['ship.boarded', { ship: 'ANVL_Carrack', own: true }],
      ['economy.buy', { price: 50, item: 'medpen', amount: 1 }],
      ['blueprint.received', { name: 'Historic Blueprint' }],
      ['law.crime', { crime: 'Trespass' }],
      ['travel.location', { code: 'Area18', name: 'Area18' }],
    ] as const) insert.run('2025-03-04T10:05:00Z', type, JSON.stringify(data));
    store.db.exec(`INSERT INTO mentions(event_id,name,role) VALUES(1,'Wingmate','party'),(2,'Wingmate','crew'),(3,'Pirate','nemesis')`);
    store.close();
    store = new Store(path);
    const archive = sqliteArchive(store, { lookup: () => null }, async () => nameIndex([
      { className: 'ANVL_Carrack', name: 'Carrack', gameName: 'Anvil Carrack' },
    ]));
    setLang('en');
    const summary = archive.summary('last')!;
    assert.deepEqual(summary.summary.completed, ['Supply Run']);
    assert.deepEqual(summary.summary.companions, ['Wingmate']);
    assert.equal(summary.summary.deaths, 2);
    assert.equal(summary.summary.spent, 50);
    assert.deepEqual(summary.summary.crimes, ['Trespass']);
    assert.match(summary.text, /Contracts: 1 completed/);
    assert.match(summary.text, /Blueprints: Historic Blueprint/);
    assert.match(summary.text, /With: Wingmate/);
    assert.match(summary.text, /3 ships destroyed · 1 lost · 2 deaths/);
    const year = await archive.year(2025);
    assert.deepEqual(year.ships, [{ name: 'Anvil Carrack', uses: 1 }]);
    assert.deepEqual(year.companions, [{ name: 'Wingmate', sessions: 1 }]);
    assert.deepEqual(year.nemeses, [{ name: 'Pirate', times: 1 }]);
    assert.equal(year.missions.completed, 1);
    assert.equal(year.qtJumps, 4);
    assert.equal(year.spent, 50);
    assert.equal(archive.history().sessions.length, 1);
    setLang('es');
    assert.match(archive.summary(1)!.text, /Contratos: 1 completado/);
    assert.match(archive.summary(1)!.text, /Supply Run/);
  } finally {
    setLang('en');
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
