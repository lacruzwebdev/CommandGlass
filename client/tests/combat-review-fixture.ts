import type { Page } from '@playwright/test';
import { isolate, liveFixture } from './edge-fixture';

const ranked = (prefix: string) => Array.from({ length: 16 }, (_, i) => ({
  key: `${prefix} ${i + 1} — long distance expedition squadron`, n: 12345 - i * 500,
}));
export const combat = {
  shipsLost: 12345, vehiclesDestroyed: 98765, deaths: 4321, kills2025: 5678,
  lostBy: ranked('Pilot'), lostReasons: ranked('Collision with abandoned station'),
  lostShips: ranked('Anvil Carrack Expedition'), destroyedShips: ranked('Aegis Hammerhead'),
  deathCauses: ranked('Environmental exposure beyond shelter'), crimeTypes: ranked('Aggravated assault'),
  crimes: Array.from({ length: 10 }, (_, i) => ({
    ts: '2026-11-27T12:00:00Z', crime: `Crime ${i + 1}`, against: 'Crusader Security expedition patrol',
  })),
  feed: Array.from({ length: 40 }, (_, i) => ({
    id: i + 1, ts: '2026-11-27T12:00:00Z', type: 'combat',
    summary: `Incident ${i + 1} — Anvil Carrack Expedition encountered a long range patrol near the abandoned station`,
    tone: (['good', 'bad', 'neutral'] as const)[i % 3],
  })),
};

export async function combatFixture(page: Page, data = combat) {
  await isolate(page);
  await liveFixture(page);
  await page.clock.setFixedTime(new Date('2026-11-27T13:00:00Z'));
  await page.route('**/api/combat', route => route.fulfill({ json: data }));
}
