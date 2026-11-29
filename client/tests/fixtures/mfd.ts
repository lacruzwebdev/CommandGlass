import type { Page } from '@playwright/test';
import { archiveDataFixture } from '../archive-24-fixture';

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
    return state.failed ? route.abort() : route.fulfill({ json: state.telemetry });
  });
}
