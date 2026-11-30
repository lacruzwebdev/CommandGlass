import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MapApplication, historyPlaces, type MapSource, type MapData, type PlaceRow } from '../../modules/map/index.ts';

test('Map combines visited hidden locations, fallback systems and jumps without exposing undiscovered locations', () => {
  const source: MapSource = {
    info: { source: 'simulated', build: '4.10', fetchedAt: null, error: null },
    get: () => ({
      systems: [{ name: 'Stanton', belts: [], bodies: [
        { id: 'known', name: 'Known', kind: 'outpost', parent: null, x: 10, y: 20, hidden: true },
        { id: 'secret', name: 'Secret', kind: 'outpost', parent: null, x: 30, y: 40, hidden: true },
      ] }],
      jumps: [['Stanton', 'Pyro']],
    }),
  };
  const place = { code: 'RR_JP_NyxCastra', name: 'Known', system: 'Stanton', body: null, planet: null, visits: 2, first: 'first', last: 'last' };
  const map = new MapApplication({
    source,
    history: () => ({ places: [place, { ...place, code: 'Nyx_Levski', name: 'Levski', system: 'Nyx' }], route: [{ ...place, ts: 'last' }], routeSessionId: 7, gameBuild: '4.10' }),
    location: () => ({ code: 'GrimHEX', name: 'Known', system: 'Stanton', body: null, since: 'now' }),
  });
  const result = map.read();
  assert.deepEqual(result.systems.map(s => [s.name, s.bodies.map(b => b.id)]), [['Stanton', ['known']], ['Nyx', []]]);
  assert.equal(result.current?.at, 'known');
  assert.equal(result.route[0]?.at, 'known');
  assert.equal(result.routeSessionId, 7);
  assert.deepEqual(result.jumps, [{ a: 'Stanton', b: 'Pyro', visits: 0 }, { a: 'Nyx', b: 'Stanton', visits: 2 }]);
});

test('Map retains history without cartography, then reads new cache, errors, sessions and locations', () => {
  let data: MapData | null = null;
  let rows: PlaceRow[] = [];
  let current: { code: string; name: string; system: string | null; body: string | null; since: string } | null = null;
  const source: MapSource = { get: () => data, info: { source: 'simulated', build: null, fetchedAt: null, error: null } };
  const map = new MapApplication({ source, history: () => ({ ...historyPlaces(rows), gameBuild: null }), location: () => current });
  assert.deepEqual(map.read(), { starmap: source.info, gameBuild: null, systems: [], jumps: [], places: [], route: [], routeSessionId: null, current: null });
  current = { code: 'GrimHEX', name: 'Grim HEX', system: null, body: null, since: 'first' };
  rows = [{ session_id: 1, ts: 'first', data: JSON.stringify(current) }];
  const unavailable = map.read();
  assert.deepEqual(unavailable.systems, [{ name: 'Stanton', belts: [], bodies: [] }]);
  assert.equal(unavailable.current?.body, 'Yela');
  assert.equal(unavailable.current?.at, null);
  source.info.error = 'Network unavailable';
  assert.equal(map.read().starmap.error, 'Network unavailable');
  data = { systems: [{ name: 'Stanton', belts: [], bodies: [{ id: 'yela', name: 'Yela', kind: 'moon', parent: null, x: 100, y: 200 }] }], jumps: [] };
  source.info.build = 'cached-build';
  assert.equal(map.read().current?.at, 'yela');
  assert.equal(map.read().current?.exact, false);
  assert.equal(map.read().starmap.error, 'Network unavailable');
  current = { ...current, since: 'second' };
  rows.push({ session_id: 2, ts: 'second', data: JSON.stringify(current) });
  const updated = map.read();
  assert.equal(updated.places[0]?.visits, 2);
  assert.equal(updated.routeSessionId, 2);
  assert.equal(updated.route.length, 1);
  assert.equal(updated.route[0]?.ts, 'second');
  assert.equal(updated.current?.since, 'second');
});
