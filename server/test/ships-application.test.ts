import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Ships } from '../../modules/ships/index.ts';
import { shipOperation } from '../src/adapters/ships-ipc.ts';
import { setLang } from '../src/i18n.ts';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../src/store/db.ts';
import { WikiCatalog } from '../src/game/catalog.ts';
import { createShips } from '../src/adapters/ships.ts';
import { emptyState } from '../src/state/reducer.ts';
import { buildWrapped } from '../src/store/wrapped.ts';

test('ship queries preserve missing data and resolve equipment names without changing history', async () => {
  setLang('en');
  const history = { fleet: null, loadout: { hand: { cls: 'unknown', at: 'yesterday' } }, lastEventAt: 'today' };
  const ships = new Ships({
    catalog: { vehicleNames: async () => [], itemName: async () => null, ship: async () => null, upgrades: async () => [] },
    history: { states: () => [history], list: () => [] },
    localItemName: () => null,
    language: () => 'en',
  });
  assert.deepEqual(await ships.list(), {
    ships: [], fleet: null, loadout: [{ port: 'hand', cls: 'unknown', at: 'yesterday', name: 'unknown' }], loadoutAt: 'today',
  });
  assert.equal(await ships.detail('unknown'), null);
  assert.deepEqual(await ships.names(), []);
  assert.equal(history.loadout.hand.cls, 'unknown');
  assert.deepEqual(await shipOperation('shipDetail', '../invalid', ships), { status: 400, body: { error: 'Invalid ship request' } });
  assert.deepEqual(await shipOperation('shipDetail', 'unknown', ships), { status: 404, body: { error: 'The wiki has no page for this ship' } });
});

test('SQLite historical ships enrich Archive and equipment; cached catalog survives source loss and localizes upgrades', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'cg-ships-64-'));
  const store = new Store(join(dir, 'ships.db'));
  t.after(() => { store.close(); rmSync(dir, { recursive: true, force: true }); });
  let offline = false;
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    requests++;
    if (offline) throw new Error('catalog offline');
    if (url.includes('/vehicles?')) return Response.json({ data: [{ class_name: 'ANVL_Arrow', name: 'Arrow', game_name: 'Anvil Arrow' }] });
    if (url.includes('/vehicles/')) return Response.json({ data: {
      class_name: 'ANVL_Arrow', name: 'Arrow', cargo_capacity: 0,
      ports: [
        { name: 'shield1', sizes: { max: 1 }, equipped_item: { name: 'Stock', type: 'Shield', class_name: 'SHLD_Stock' } },
        { name: 'shield2', sizes: { max: 1 }, equipped_item: { name: 'Stock', type: 'Shield', class_name: 'SHLD_Stock' } },
      ],
    } });
    if (url.includes('/items?')) return Response.json({ data: Array.from({ length: 10 }, (_, i) => ({
      name: `Shield ${i}`, class_name: `SHLD_${i}`, shield: { max_health: i * 100 },
    })) });
    return Response.json({ data: { name: 'Catalog equipment' } });
  });
  const session = store.openSession('historical', null, 1);
  store.insertEvents(session.id, [{
    ts: '2026-11-28T12:00:00Z', type: 'ship.boarded', category: 'travel', importance: 1,
    summary: 'Historical Arrow', data: { ship: 'Anvil Arrow', own: true },
  }]);
  const state = emptyState();
  state.startedAt = state.lastEventAt = '2026-11-28T12:00:00Z';
  state.fleet = { total: 2, entitlements: 1, at: state.lastEventAt };
  state.loadout = { hand: { cls: 'equipment', at: state.lastEventAt } };
  store.updateSessionProgress(session.id, 0, 1, state);
  const catalog = new WikiCatalog(dir);
  const ships = createShips(store, { state: null }, catalog);
  setLang('en');
  const list = await ships.list();
  assert.equal(list.ships[0]?.className, 'ANVL_Arrow');
  assert.equal(list.loadout[0]?.name, 'Catalog equipment');
  assert.equal(list.fleet?.total, 2);
  // The active Archive consumer obtains the same canonical names through the public module.
  assert.deepEqual(buildWrapped(store, 2026, await ships.resolver()).ships, [{ name: 'Anvil Arrow', uses: 1 }]);
  const detail = await ships.detail('ANVL_Arrow');
  assert.equal(detail?.spec.cargo, 0);
  assert.equal(detail?.spec.hull, null);
  assert.equal(detail?.upgrades.length, 1);
  assert.deepEqual(detail?.upgrades[0]?.stock, ['Stock', 'Stock']);
  assert.equal(detail?.upgrades[0]?.options.length, 8);
  assert.equal(detail?.upgrades[0]?.options[0]?.name, 'Shield 9');
  assert.equal(detail?.upgrades[0]?.options[0]?.statLabel, 'Shield HP');
  const fetched = requests;
  offline = true;
  assert.deepEqual(await ships.list(), list);
  assert.equal(requests, fetched, 'fresh persisted cache avoids the source');
  t.mock.method(Date, 'now', () => new Date('2099-01-01').getTime());
  setLang('es');
  const recovered = createShips(store, { state: null }, new WikiCatalog(dir));
  assert.deepEqual(await recovered.list(), list);
  assert.equal((await recovered.detail('ANVL_Arrow'))?.upgrades[0]?.options[0]?.statLabel, 'Vida del escudo');
  assert.equal(await recovered.detail('UNKNOWN'), null);
  assert.equal(await recovered.itemName('UNKNOWN'), 'UNKNOWN');
});
