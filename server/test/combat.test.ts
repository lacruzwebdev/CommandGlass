import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../src/store/db.ts';
import { Combat } from '../../modules/combat/index.ts';
import { sqliteCombat } from '../src/adapters/combat/sqlite.ts';
import { combatPresentation } from '../src/adapters/combat/presentation.ts';
import { setLang } from '../src/i18n.ts';

test('historical combat survives reopen, deduplicates corpse bursts and keeps categories distinct', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cg-combat-'));
  let store = new Store(join(dir, 'history.db'));
  try {
    setLang('en');
    const session = store.openSession('archive-2025', '2025', 1);
    const insert = store.db.prepare('INSERT INTO events(session_id,ts,type,category,importance,summary,summary_en,data) VALUES (?,?,?,?,?,?,?,?)');
    const add = (type: string, data: object, minute: number, summary = type, english: string | null = null) =>
      insert.run(session.id, `2025-06-01T12:${String(minute).padStart(2, '0')}:00Z`, type, 'combat', 1, summary, english, JSON.stringify(data));
    add('combat.vehicle_destroyed', { mine: true, destroyed: true, killer: 'PU_Pirate_123456', ship: 'Anvil Arrow', reason: 'Collision' }, 0, 'Nave perdida', 'Ship lost');
    add('combat.vehicle_destroyed', { mine: false, byMe: true, destroyed: true, ship: 'Drake Cutlass (criminal AI)' }, 1);
    add('combat.vehicle_destroyed', { mine: true, destroyed: false, ship: 'Disabled only' }, 2);
    add('combat.actor_death', { victimIsMe: true, damageType: 'Bullet' }, 3);
    add('health.death', {}, 4);
    add('health.death', {}, 5);
    add('combat.actor_death', { killerIsMe: true, victimIsMe: false }, 6);
    add('law.crime', { crime: 'Homicide', against: 'Pilot' }, 7);
    add('economy.refinery', { station: 'ARC-L1', orders: 2 }, 8);
    add('ship.boarded', { ship: 'Unrelated' }, 9);
    store.close();
    store = new Store(join(dir, 'history.db'));
    const combat = new Combat(sqliteCombat(store), combatPresentation);
    const result = combat.read();
    assert.equal(result.shipsLost, 1);
    assert.equal(result.vehiclesDestroyed, 1);
    assert.equal(result.deaths, 1);
    assert.equal(result.kills2025, 1);
    assert.deepEqual(result.lostBy, [{ key: 'NPC', n: 1 }]);
    assert.deepEqual(result.destroyedShips, [{ key: 'Drake Cutlass', n: 1 }]);
    assert.deepEqual(result.deathCauses, [{ key: 'Bullet', n: 1 }]);
    assert.deepEqual(result.crimeTypes, [{ key: 'Homicide', n: 1 }]);
    assert.deepEqual(result.refinery, [{ ts: '2025-06-01T12:08:00Z', station: 'ARC-L1', orders: 2 }]);
    assert.deepEqual(result.feed.map(e => e.tone), ['bad', 'good', 'bad', 'good', 'bad']);
    assert.equal(result.feed.at(-1)?.summary, 'Ship lost');
    assert.equal(result.feed[0]?.summary, 'law.crime'); // old rows without English remain readable
    setLang('es');
    assert.equal(combat.read().feed.at(-1)?.summary, 'Nave perdida');
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('empty archives and bounded recent feeds retain full historical totals across sessions', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cg-combat-'));
  const store = new Store(join(dir, 'history.db'));
  try {
    setLang('en');
    const combat = new Combat(sqliteCombat(store), combatPresentation);
    assert.deepEqual(combat.read(), {
      shipsLost: 0, vehiclesDestroyed: 0, deaths: 0, kills2025: 0,
      lostBy: [], lostReasons: [], lostShips: [], destroyedShips: [],
      deathCauses: [], crimes: [], crimeTypes: [], refinery: [], feed: [],
    });
    const first = store.openSession('first-archive', '2025', 1);
    const second = store.openSession('second-archive', '2026', 1);
    const insert = store.db.prepare('INSERT INTO events(session_id,ts,type,category,importance,summary,data) VALUES (?,?,?,?,?,?,?)');
    for (let i = 0; i < 65; i++) {
      const session = i < 30 ? first : second;
      const ts = new Date(Date.UTC(2025, 0, 1, 0, i)).toISOString();
      insert.run(session.id, ts, 'law.crime', 'combat', 1, `Crime ${i}`, JSON.stringify({ crime: 'Assault' }));
      insert.run(session.id, ts, 'economy.refinery', 'economy', 1, `Refinery ${i}`, JSON.stringify({ station: `Station ${i}` }));
    }
    const result = combat.read();
    assert.equal(result.crimes.length, 40);
    assert.deepEqual(result.crimeTypes, [{ key: 'Assault', n: 65 }]);
    assert.equal(result.feed.length, 60);
    assert.equal(result.feed[0]?.summary, 'Crime 64');
    assert.equal(result.feed.at(-1)?.summary, 'Crime 5');
    assert.equal(result.refinery.length, 30);
    assert.equal(result.refinery[0]?.station, 'Station 64');
    assert.equal(result.refinery.at(-1)?.station, 'Station 35');
    assert.equal(result.refinery[0]?.orders, 1);
    assert.equal(result.crimes[0]?.against, null);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
