import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { snapshot, events } from './tests/edge-fixture';
import { telemetry } from './tests/telemetry-fixture';
import { baseActions } from './tests/mandos-fixture';
import { extraActions } from './tests/mandos-extra-fixture';

// Deliberately independent of vite.config.ts: no proxy, backend or installed app.
// All mutable state is process-local. Restart to reset.
let lang = 'es';
const sent: unknown[] = [];
export default defineConfig({
  plugins: [react(), {
    name: 'isolated-edge-sample',
    transformIndexHtml(html) {
      return html.replace('<head>', '<head><script type="module" src="/tests/application-fixture.ts"></script>').replace('<title>', '<title>[FIXTURE #10] ');
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://127.0.0.1');
        if (!url.pathname.startsWith('/api/')) return next();
        const json = (value: unknown, status = 200) => {
          res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify(value));
        };
        const body = async () => {
          let text = '';
          for await (const chunk of req) text += chunk;
          return JSON.parse(text || '{}');
        };
        try {
          switch (url.pathname) {
            case '/api/stream': {
              res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
              res.write(`event: state\ndata: ${JSON.stringify(snapshot)}\n\n`);
              const heartbeat = setInterval(() => res.write(': fixture heartbeat\n\n'), 10000);
              res.on('close', () => clearInterval(heartbeat));
              return;
            }
            case '/api/settings':
              if (req.method === 'POST') lang = (await body()).lang ?? lang;
              return json({ lang });
            case '/api/client-log': return json({ ok: true });
            case '/api/events': return json(events);
            case '/api/telemetry': {
              const value = telemetry();
              // Each tab selects its scenario through the document URL.
              const referer = new URL(req.headers.referer ?? '/', 'http://127.0.0.1');
              if (referer.searchParams.get('sample') === 'foot') {
                return json({ ...value, vehicle: null, weapons: null,
                  actor: { ...value.actor, locomotion: 1, crewRole: 0, seatName: '' } });
              }
              return json(value);
            }
            case '/api/controls':
              return json({ available: true, catalog: {
                maps: [{ name: 'fixture', label: 'Fixture', category: 'flight', actions: [...baseActions, ...extraActions] }],
                extractedAt: '', userProfile: null, userProfileChangedAt: null,
              } });
            case '/api/controls/focus': return json({ focused: true, foreground: 'Fixture (simulated)' });
            case '/api/controls/send':
              sent.push({ at: new Date().toISOString(), ...await body() });
              if (sent.length > 200) sent.shift();
              return json({ ok: true });
            case '/api/preview/actions': return json(sent);
            case '/api/sessions':
            case '/api/contacts': return json([]);
            case '/api/overview': return json(null);
            default: return json({ error: 'Isolated preview: unavailable' }, 503);
          }
        } catch {
          return json({ error: 'Invalid fixture request' }, 400);
        }
      });
    },
  }],
  server: { host: '127.0.0.1', port: 4190, strictPort: true },
});
