import type { Page } from '@playwright/test';
import { telemetry } from '../telemetry-fixture';
import { archiveDataFixture } from '../archive-24-fixture';
import { combat } from '../combat-review-fixture';

interface MfdState {
  requests: unknown[];
  telemetry: unknown;
  focused?: boolean;
  failed?: boolean;
  error?: string;
  reads?: number;
}

/** Shared HTTP boundary only; each scenario supplies its catalog and observations. */
export async function mockMfd(page: Page, state: MfdState) {
  await page.setViewportSize({ width: 2560, height: 720 });
  await page.addInitScript(() => {
    if (!localStorage.getItem('cg-mandos')) localStorage.setItem('cg-mandos', JSON.stringify({ mode: 'nave', auto: false }));
  });
  await page.route('**/api/**', route => route.fulfill({ json: {} }));
  await archiveDataFixture(page);
  await page.route('**/api/combat', route => route.fulfill({ json: combat }));
  await page.route('**/api/settings', route => route.fulfill({ json: { lang: 'en', theme: 'Anvil' } }));
  await page.route('**/api/stream', route => route.fulfill({
    contentType: 'text/event-stream', body: 'retry: 100\nevent: settings\ndata: {"lang":"en","theme":"Anvil"}\n\n',
  }));
  await page.route('**/api/controls/focus', route => route.fulfill({ json: { focused: state.focused ?? true } }));
  await page.route('**/api/controls/send', route => {
    state.requests.push(route.request().postDataJSON());
    return route.fulfill({ json: state.error ? { ok: false, reason: 'error', message: state.error } : { ok: true } });
  });
  await page.route('**/api/telemetry', route => {
    if (state.reads !== undefined) state.reads++;
    // Scenarios override fields; the HTTP contract always supplies a complete vehicle.
    const snapshot = state.telemetry;
    const json = snapshot && typeof snapshot === 'object' && 'vehicle' in snapshot
      && snapshot.vehicle && typeof snapshot.vehicle === 'object'
      ? { ...snapshot, vehicle: {
        ...telemetry().vehicle, name: '', className: '', gear: 0, vtol: 0,
        speed: null, hydrogen: null, heading: null, altitude: null, radarAltitude: null,
        power: Array(9).fill(null), ...snapshot.vehicle,
      } } : snapshot;
    return state.failed ? route.abort() : route.fulfill({ json });
  });
}
