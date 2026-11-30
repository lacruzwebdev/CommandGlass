import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Contracts, enrichContract } from '../../modules/contracts/index.ts';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../src/store/db.ts';
import { WikiMissions, slimMission } from '../src/game/wiki.ts';
import { CommunityContracts } from '../src/game/starstrings.ts';
import { createContracts } from '../src/adapters/contracts.ts';
import { setLang } from '../src/i18n.ts';

test('contracts retain history, wiki statistics and unavailable source metadata', () => {
  const contracts = new Contracts({
    missions: () => [{ id: 'one', title: 'Bounty', contract: 'Bounty', generator: null, kind: 'caza', sessionId: 1,
      acceptedAt: '2026-11-28T12:00:00Z', endedAt: '2026-11-28T12:10:00Z', outcome: 'completed', objectives: [] }],
    blueprints: () => [], language: () => 'en',
    wiki: { lookup: () => null, info: { error: 'offline', count: 0 } },
    community: { lookup: () => null, info: { error: 'offline' } },
  });
  assert.equal(contracts.list().totals.completed, 1);
  assert.equal(contracts.list().kinds[0]?.label, 'Bounty Hunting');
  assert.equal(contracts.detail('one')?.mission.title, 'Bounty');
  assert.equal(contracts.detail('one')?.intel, null);
  assert.deepEqual(contracts.detail('one')?.wiki, { error: 'offline', count: 0 });
  assert.equal(contracts.detail('missing'), null);
});

test('SQLite contracts retain cached rewards, source matching, history briefing and language after source failure', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'cg-contracts-'));
  const store = new Store(join(dir, 'contracts.db'));
  const fetchedAt = new Date().toISOString();
  mkdirSync(join(dir, 'game', 'community'), { recursive: true });
  writeFileSync(join(dir, 'game', 'wiki-missions.json'), JSON.stringify({
    cacheVersion: 1, fetchedAt, gameVersion: '4.5', missions: [
      slimMission({ debug_name: 'Guild_Bounty', title: 'External title', faction: { name: 'Guild' },
        reward_min: 2500, reward_max: 5000, reputation_gained: [{ faction: 'Guild', amount: 25 }] }),
      slimMission({ debug_name: 'Other', title: 'Game title', faction: { name: 'Wrong title match' } }),
    ],
  }));
  const file = join(dir, 'game', 'community', 'starstrings-contracts-LIVE.ini');
  writeFileSync(file, 'guild_title=<EM4>Game title</EM4>\nguild_desc=<EM4>Debug Name(s):</EM4> Guild_Bounty\\n<EM4>Reputation Awarded:</EM4> 150\\n');
  writeFileSync(`${file}.json`, JSON.stringify({ fetchedAt }));
  const wiki = new WikiMissions(dir);
  const community = new CommunityContracts(dir, dir);
  t.mock.method(globalThis, 'fetch', async () => new Response('offline', { status: 503 }));
  try {
    await Promise.all([wiki.refresh(), community.refresh()]);
    const session = store.openSession('contracts', null, 1);
    const insert = (type: string, data: Record<string, unknown>, ts: string) => store.insertEvents(session.id, [{
      type, data, ts, category: 'mission', importance: 1, summary: type, mentions: [],
    }]);
    insert('mission.info', { missionId: 'previous', contract: 'Guild_Bounty' }, '2026-11-28T10:00:00Z');
    insert('mission.accepted', { missionId: 'previous', title: 'Game title' }, '2026-11-28T10:00:00Z');
    insert('mission.objective', { missionId: 'previous', objective: 'Find the ship' }, '2026-11-28T10:01:00Z');
    insert('mission.objective', { missionId: 'previous', objective: 'Protect the ship' }, '2026-11-28T10:02:00Z');
    insert('mission.completed', { missionId: 'previous' }, '2026-11-28T10:10:00Z');
    insert('mission.info', { missionId: 'current', contract: 'Guild_Bounty' }, '2026-11-29T10:00:00Z');
    insert('mission.accepted', { missionId: 'current', title: 'Game title' }, '2026-11-29T10:00:00Z');
    insert('blueprint.received', { name: 'Arrow' }, '2026-11-28T10:10:00Z');
    insert('blueprint.received', { name: 'Arrow' }, '2026-11-29T10:10:00Z');
    const contracts = createContracts(store, wiki, community);
    setLang('en');
    const detail = contracts.detail('current')!;
    assert.equal(detail.mission.title, 'Game title');
    assert.equal(detail.intel?.faction, 'Guild');
    assert.equal(detail.intel?.rewardMin, 2500);
    assert.equal(detail.community?.reputationValue, 150);
    assert.ok(detail.wiki.error);
    assert.ok(detail.communityInfo.error);
    assert.equal(detail.briefing.label, 'Bounty Hunting');
    assert.deepEqual(detail.briefing.previous?.steps, ['Find the ship', 'Protect the ship']);
    // Historical faction totals deliberately remain wiki estimates, not live community reputation.
    assert.deepEqual(contracts.list(1).factions, [{ faction: 'Guild', total: 2, completed: 1, reputation: 25 }]);
    assert.equal(contracts.list(1).missions.length, 1);
    assert.equal(contracts.list(1).totals.total, 2);
    setLang('es');
    assert.equal(contracts.detail('current')?.briefing.label, 'Cazarrecompensas');
    assert.deepEqual(contracts.blueprints(), { received: [{ name: 'Arrow', ts: '2026-11-28T10:10:00Z' }] });
    insert('mission.completed', { missionId: 'current' }, '2026-11-29T10:15:00Z');
    assert.equal(contracts.detail('current')?.mission.outcome, 'completed');
    assert.equal(contracts.list().factions[0]?.reputation, 50);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('received blueprints use the first receipt and live enrichment preserves source precedence', () => {
  const contracts = new Contracts({
    missions: () => [], language: () => 'es',
    blueprints: () => [{ name: 'Arrow', ts: '2026-11-29' }, { name: 'Arrow', ts: '2026-11-28' }],
    wiki: { lookup: () => null, info: {} }, community: { lookup: () => null, info: {} },
  });
  assert.deepEqual(contracts.blueprints(), { received: [{ name: 'Arrow', ts: '2026-11-28' }] });
  const wiki = { faction: 'Guild', giver: null, rankRequired: null, rewardMin: 0, rewardMax: 500,
    illegal: false, reputation: [{ faction: 'Guild', amount: 10, scope: null }] };
  const community = { reputationValue: 150, cooldown: '10 min', hasBlueprints: true, hostiles: ['Arrow'] };
  const mission = { contract: 'Bounty', title: 'From the game', objective: 'Protect' };
  const result = enrichContract(mission, wiki, community, 'reputation');
  assert.equal(result.title, 'From the game');
  assert.equal(result.intel?.reputation[0]?.amount, 150);
  assert.equal(result.intel?.rewardMin, 0);
  assert.equal(result.intel?.blueprints, true);
  assert.equal(enrichContract(mission, wiki, null, 'reputation').intel?.reputation[0]?.amount, 10);
  assert.equal(enrichContract(mission, null, null, 'reputation').intel, null);
});
