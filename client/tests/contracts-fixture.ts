import type { Page } from '@playwright/test';
import type { Mission, MissionsResponse } from '../src/types';
import { isolate, liveFixture, snapshot } from './edge-fixture';

export const title = 'Expedition recovery — retrieve the stranded research crew beyond the remote microTech orbital station';
export const missions: MissionsResponse = {
  missions: Array.from({ length: 75 }, (_, i) => ({
    id: `contract-${i}`, title: `${title} ${i + 1}`, contract: 'Remote expedition', generator: null,
    kind: i % 2 ? 'transporte' : 'recuperacion', sessionId: 1,
    acceptedAt: '2026-11-27T12:00:00Z', endedAt: '2026-11-27T12:30:00Z',
    outcome: i % 2 ? 'failed' : 'completed', faction: 'microTech independent research and recovery division',
    objectives: Array.from({ length: 24 }, (_, j) => ({
      text: `Objective ${j + 1}: Recover expedition supplies from the remote research outpost and return them safely`,
      at: '2026-11-27T12:15:00Z', state: j === 23 ? 'active' : 'done',
    })),
  })),
  kinds: [
    { kind: 'recuperacion', label: 'Recovery', total: 38, completed: 38, failed: 0, abandoned: 0, medianMinutes: 30 },
    { kind: 'transporte', label: 'Delivery', total: 37, completed: 0, failed: 37, abandoned: 0, medianMinutes: null },
  ],
  factions: [{ faction: 'microTech independent research and recovery division', total: 75, completed: 38, reputation: 123456 }],
  totals: { total: 75, completed: 38, failed: 37, abandoned: 0, successRate: 51 },
  wiki: { count: 1, fetchedAt: null, gameVersion: '4.7', error: null },
};

export function detail(mission: Mission) {
  return {
    mission, briefing: {
      kind: mission.kind, label: 'Recovery', outline: ['Locate the research outpost', 'Return safely with the recovered cargo'],
      gear: ['Medical supplies and a long-range transport ship'], tips: ['Check your route before leaving the station'],
      previous: null, record: { total: 3, completed: 2, failed: 1, abandoned: 0 },
    },
    intel: {
      giver: 'microTech research division', faction: 'microTech', rankRequired: 'Experienced expedition specialist',
      rewardMin: 125000, rewardMax: 250000, currency: 'UEC', systems: ['Stanton'], enemies: { min: 2, max: 4 },
      minutes: 60, reputation: [{ faction: 'microTech', amount: 1500 }], shareable: true, combat: true, illegal: false,
    },
    wiki: missions.wiki,
    community: { reputation: '1500', cooldown: '30 min', hostiles: ['Anvil Carrack Expedition'], blueprints: [{ rank: 'Expert', items: ['Expedition equipment blueprint'] }] },
    communityInfo: { source: 'StarStrings', channel: 'LIVE', fetchedAt: null, count: 1 },
  };
}

export async function contractsFixture(page: Page, active: boolean | number = false) {
  await isolate(page);
  const state = structuredClone(snapshot);
  state.state!.missions = Array.from({ length: typeof active === 'number' ? active : active ? 1 : 0 }, (_, i) => ({
    ...snapshot.state!.missions[0], id: `contract-${i}`, title: `${title} ${i + 1}`,
  }));
  await liveFixture(page, state);
  await page.route('**/api/missions', route => route.fulfill({ json: missions }));
  await page.route('**/api/missions/*', route => {
    const id = decodeURIComponent(new URL(route.request().url()).pathname.split('/').pop()!);
    return route.fulfill({ json: detail(missions.missions.find(m => m.id === id)!) });
  });
}
