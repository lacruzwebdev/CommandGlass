import type { Page } from '@playwright/test';
import type { GameEvent, Snapshot } from '../src/types';

/** Simulate a preference update broadcast from the desktop settings window. */
export async function setPreferences(page: Page, change: { lang?: string; theme?: string }) {
  const settings = await page.evaluate(change => {
    const settings = {
      lang: change.lang?.toLowerCase() ?? document.documentElement.lang,
      theme: change.theme ?? localStorage.getItem('cg-theme') ?? 'RSI',
    };
    window.dispatchEvent(new CustomEvent('fixture-stream', { detail: { type: 'settings', data: settings } }));
    return settings;
  }, change);
  await page.waitForFunction(settings =>
    document.documentElement.lang === settings.lang &&
    document.querySelector('.app')?.getAttribute('data-theme') === settings.theme, settings);
}

/** Fail closed: no test request is allowed to reach Vite's real PC proxy. */
export async function isolate(page: Page) {
  let lang = 'en';
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/settings') {
      if (route.request().method() === 'POST') lang = route.request().postDataJSON().lang;
      return route.fulfill({ json: { lang } });
    }
    if (path === '/api/client-log') return route.fulfill({ json: { ok: true } });
    if (path === '/api/stream') return route.fulfill({ contentType: 'text/event-stream', body: '' });
    if (['/api/events', '/api/sessions', '/api/contacts'].includes(path)) return route.fulfill({ json: [] });
    if (path === '/api/overview') return route.fulfill({ json: null });
    return route.fulfill({ status: 503, json: { error: 'Isolated test: unavailable' } });
  });
}

const ts = '2026-11-27T12:00:00Z';
export const snapshot: Snapshot = {
  channel: 'PTU',
  status: { path: '', found: true, active: true, sessionId: 1, sessionKey: 'edge', lastWriteAt: ts },
  state: {
    sessionKey: 'edge', build: 'test', startedAt: ts, endedAt: null, lastEventAt: ts,
    player: { name: 'Edge pilot', geid: '1' },
    shard: { id: '1', label: 'EU Persistent Universe 001', region: 'EU' },
    location: { code: 'a', name: 'New Babbage Interstellar Spaceport', body: 'microTech', system: 'Stanton', since: ts },
    jurisdiction: { name: 'microTech planetary jurisdiction', lawless: false, since: ts },
    armistice: true, monitored: true,
    ship: { name: 'Anvil Carrack Expedition exploration vessel', owner: 'Edge pilot', own: true, since: ts },
    lastQt: null,
    missions: Array.from({ length: 15 }, (_, i) => ({
      id: `${i}`, title: `Rescue contract ${i + 1} — long distance expedition`,
      acceptedAt: ts, objective: 'Reach the remote research outpost and recover the stranded crew',
      objectivesDone: 0, generator: null, contract: null,
    })),
    injuries: ['Head', 'Torso', 'LeftArm', 'RightArm', 'LeftLeg', 'RightLeg'].map(part => ({ part, severity: 'Severe', tier: 1, at: ts })),
    stats: { rewardsAuec: 20000, spentAuec: 4000, missionsCompleted: 5, missionsFailed: 1, qtJumps: 12, shipsLost: 1, vehiclesDestroyed: 3, kills: 4, deaths: 2, locationsVisited: 7 },
  },
};

export async function liveFixture(page: Page, value = snapshot) {
  await page.addInitScript((state) => {
    class FixtureStream extends EventTarget {
      static OPEN = 1;
      readyState = 1;
      onopen: (() => void) | null = null;
      onerror: (() => void) | null = null;
      closed = false;
      constructor() {
        super();
        window.addEventListener('fixture-stream', (event) => {
          if (this.closed) return;
          const { type, data } = (event as CustomEvent).detail;
          this.dispatchEvent(new MessageEvent(type, { data: JSON.stringify(data) }));
        });
        queueMicrotask(() => {
          if (this.closed) return;
          this.onopen?.();
          this.dispatchEvent(new MessageEvent('state', { data: JSON.stringify(state) }));
        });
      }
      close() { this.closed = true; }
    }
    Object.defineProperty(window, 'EventSource', { value: FixtureStream });
  }, value);
}

export const events: GameEvent[] = Array.from({ length: 14 }, (_, i) => ({
  id: 14 - i, sessionId: 1, ts, type: 'location', category: 'travel', importance: 1,
  summary: `Expedition event ${14 - i}`, data: {},
}));
