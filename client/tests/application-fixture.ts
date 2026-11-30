// Only the isolated Vite test host loads this adapter. Existing Playwright
// routes supply the scenario data; there is no proxy to the installed app.
import type { ApplicationBridge } from '../../shared/application-ipc';

async function read(path: string, change?: unknown) {
  const response = await fetch(`/api/${path}`, change === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change),
  });
  return { status: response.status, body: await response.json() };
}

window.commandglassApplication = {
  balance: () => read('balance'), combat: () => read('combat'), economy: () => read('economy'),
  trade: request => {
    const params = new URLSearchParams();
    if (request.budget) params.set('budget', request.budget);
    if (request.scu !== undefined) params.set('scu', String(request.scu));
    if (request.illegal) params.set('illegal', '1');
    return read(`trade?${params}`);
  },
  commodity: id => read(`trade/commodity/${id}`), marketToken: token => read('trade/token', { token }),
  desktopInfo: () => read('desktop'), clientReport: report => read('client-log', report),
  saveDiagnostics: async () => ({ status: 200, body: { canceled: true } }),
  preferences: () => read('settings'), updatePreferences: change => read('settings', change),
  telemetry: () => read('telemetry'), telemetryDebug: () => read('telemetry?debug=1'),
  controlCatalog: () => read('controls'), controlFocus: () => read('controls/focus'),
  controlSend: request => read('controls/send', request),
  map: () => read('map'), contracts: () => read('missions'), contract: id => read(`missions/${encodeURIComponent(id)}`),
  blueprints: () => read('blueprints'), ships: () => read('hangar'),
  shipDetail: id => read(`hangar/ship/${encodeURIComponent(id)}`),
  shipNames: () => read('hangar/names'), catalogItemName: id => read(`hangar/item/${encodeURIComponent(id)}`),
  contacts: () => read('contacts'), contact: name => read(`contacts/${encodeURIComponent(name)}`),
  contactNote: ({name, ...change}) => read(`contacts/${encodeURIComponent(name)}/note`, change),
  historyOverview: () => read('overview'), historySessions: limit => read(`sessions?limit=${limit}`),
  historyEvents: (query = {}) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({session: query.session, min: query.minImportance, limit: query.limit,
      cat: query.categories?.join(','), q: query.search, before: query.beforeId, mention: query.mention})) {
      if (value !== undefined) params.set(key, String(value));
    }
    return read(`events?${params}`);
  },
  archiveHistory: async () => {
    const [overview, sessions] = await Promise.all([read('overview'), read('sessions?limit=60')]);
    return {status: Math.max(overview.status, sessions.status), body: {overview: overview.body, sessions: sessions.body}};
  },
  archiveSummary: id => read(`sessions/${id}/summary`), archiveYear: year => read(`wrapped?year=${year}`),
  subscribeLive: listener => {
    const stream = new EventSource('/api/stream');
    listener({event: 'connection', data: !sessionStorage.getItem('fixture-disconnected')});
    for (const event of ['state', 'settings', 'events', 'alerts', 'status'] as const) {
      stream.addEventListener(event, message => listener({event, data: JSON.parse(message.data)}));
    }
    return () => stream.close();
  },
} satisfies ApplicationBridge;
