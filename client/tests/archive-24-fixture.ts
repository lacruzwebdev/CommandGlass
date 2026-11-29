import type { Page } from '@playwright/test';
import { isolate, liveFixture } from './edge-fixture';

export const sessions = Array.from({ length: 60 }, (_, i) => ({
  id: i + 1, key: `Expedition ${i + 1} — remote research recovery`,
  build: '4.10.0-PTU.12345678',
  started_at: i === 2 ? '2026-11-27T12:00:00Z' : null,
  ended_at: i === 2 ? '2026-11-27T14:30:00Z' : null,
  player: 'Explorer', event_count: 12345 + i,
}));

export function summary(id: string) {
  return {
    summary: {
      id: Number(id) || 1, startedAt: '2026-11-27T12:00:00Z', endedAt: '2026-11-27T14:30:00Z',
      minutes: 150, shard: 'EU Persistent Universe 001', completed: [`Recovery ${id} — retrieve the stranded research expedition`],
      failed: ['Remote cargo delivery'], reputation: 120, rewards: 1234567, spent: 54321,
      places: ['New Babbage Interstellar Spaceport', 'Pyro remote research station'],
      ships: ['Anvil Carrack Expedition exploration vessel'], companions: ['LongDistanceExplorer'],
      shipsLost: 1, vehiclesDestroyed: 7, deaths: 2, qtJumps: 12,
      blueprints: ['Expedition equipment blueprint'], crimes: ['Trespassing'],
    },
    text: `Session ${id}\nRecovered the research expedition.\nRewards: 1234567 aUEC`,
  };
}

export async function archiveFixture(page: Page) {
  await isolate(page);
  await liveFixture(page);
  await archiveDataFixture(page);
}

/** Archive API contracts for tests that navigate here from another section. */
export async function archiveDataFixture(page: Page) {
  await page.route('**/api/overview', route => route.fulfill({ json: {
    sessions: 60, firstSession: '2025-01-01', hoursPlayed: 1234, events: 234567,
    missionsCompleted: 876, missionsFailed: 12, rewardsAuec: 9876543, qtJumps: 4321,
    shipsLost: 23, vehiclesDestroyed: 345, kills: 67, deaths: 89, playersMet: 456,
  } }));
  await page.route('**/api/sessions?**', route => route.fulfill({ json: sessions }));
  await page.route('**/api/sessions/*/summary', route => route.fulfill({ json: summary(new URL(route.request().url()).pathname.split('/')[3]) }));
  await page.route('**/api/wrapped?**', route => {
    const year = Number(new URL(route.request().url()).searchParams.get('year'));
    return route.fulfill({ json: {
      year, years: [2026, 2025], hours: year === 2025 ? 321 : 1234, sessions: 60,
      longest: { startedAt: '2026-11-27', minutes: 360 }, busiestDay: { day: '2026-11-27', minutes: 480 },
      missions: { completed: 876, accepted: 900, topKinds: [{ label: 'Long-distance recovery contracts', completed: 876 }] },
      ships: [{ name: 'Anvil Carrack Expedition exploration vessel', uses: 42 }],
      places: [{ name: 'New Babbage Interstellar Spaceport', visits: 64 }],
      companions: [{ name: 'LongDistanceExplorer', sessions: 32 }],
      nemeses: [{ name: 'RemoteStationDefender', times: 5 }],
      deaths: 89, shipsLost: 23, vehiclesDestroyed: 345, qtJumps: 4321, spent: 54321, rewards: 9876543,
    } });
  });
}
