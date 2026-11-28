import type { Page } from '@playwright/test';
import type { ContactDetail } from '../src/types';
import { isolate, liveFixture } from './edge-fixture';

export const longName = 'ExpeditionCommanderWithAnUnusuallyLongUnbrokenCallsign';
export const contacts: ContactDetail[] = Array.from({ length: 160 }, (_, i) => ({
  name: i === 0 ? longName : `Expedition pilot ${String(i).padStart(3, '0')}`,
  geid: `${1000 + i}`, events: 240 - i, sessions: 37, firstSeen: '2026-01-01T12:00:00Z',
  lastSeen: '2026-11-27T12:00:00Z', inSession: 1, presence: null, mark: null,
  note: 'Coordinates for the remote research station. '.repeat(35),
  counts: { party: i % 2, crew: 1, friend: 1, nemesis: 3, victim: 5, combat: 8, nearby: 2, groupSessions: 19 },
  ships: Array.from({ length: 25 }, (_, j) => ({ ship: `Carrack Expedition ${j}`, owner: 'Remote exploration team', own: false, times: 7, last: '2026-11-27T12:00:00Z' })),
  recentSessions: Array.from({ length: 25 }, (_, j) => ({ id: j + 1, startedAt: null, endedAt: null, events: 42 })),
}));

export async function contactsFixture(page: Page) {
  await isolate(page);
  await liveFixture(page);
  const records = structuredClone(contacts);
  await page.route('**/api/contacts**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/contacts') return route.fulfill({ json: records });
    const name = decodeURIComponent(path.split('/')[3]);
    const contact = records.find(c => c.name === name);
    if (path.endsWith('/note') && contact) {
      Object.assign(contact, route.request().postDataJSON());
      return route.fulfill({ json: { mark: contact.mark, note: contact.note } });
    }
    return route.fulfill({ status: contact ? 200 : 404, json: contact ?? {} });
  });
  await page.route('**/api/events?**', route => {
    const before = new URL(route.request().url()).searchParams.get('before');
    return route.fulfill({ json: Array.from({ length: before ? 1 : 60 }, (_, i) => ({
      id: before ? 1 : 100 - i, sessionId: 1, ts: '2026-11-27T12:00:00Z',
      type: 'location', category: 'travel', importance: 1, summary: before ? 'Oldest expedition encounter' : `Shared expedition encounter ${i + 1}`, data: {},
    })) });
  });
}
