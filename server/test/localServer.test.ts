import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { startServer } from '../src/api/server.ts';
import { BindingsService } from '../src/game/bindings.ts';
import { Controls } from '../../modules/controls/index.ts';
import { getLang } from '../src/i18n.ts';
import { WikiCatalog } from '../src/game/catalog.ts';
import { KeySender } from '../src/game/keysender.ts';
import { GameStarmap } from '../src/game/starmap.ts';
import { CommunityContracts } from '../src/game/starstrings.ts';
import { GameTelemetry } from '../src/game/telemetry.ts';
import { UexMarket } from '../src/game/uex.ts';
import { WikiMissions } from '../src/game/wiki.ts';
import { LiveTailer } from '../src/ingest/tailer.ts';
import { Store } from '../src/store/db.ts';
import { GameBalance } from '../../modules/balance/index.ts';
import { sqliteBalance } from '../src/adapters/balance/sqlite.ts';
import { Trade } from '../../modules/trade/index.ts';
import { tradeContext } from '../src/adapters/trade/context.ts';
import { Combat } from '../../modules/combat/index.ts';
import { sqliteCombat } from '../src/adapters/combat/sqlite.ts';
import { combatPresentation } from '../src/adapters/combat/presentation.ts';

test('servidor local: paneles sin emparejar, solo loopback y protección de Host/Origin', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'commandglass-local-'));
  const store = new Store(join(dir, 'test.db'));
  const balance = new GameBalance(sqliteBalance(store), Date.now, dir);
  const tailer = new LiveTailer(store, join(dir, 'Game.log'));
  const uex = new UexMarket(dir, () => null);
  const telemetry = new GameTelemetry();
  const { server } = startServer({
    config: { gameDir: dir, gameDirFound: false, port: 0 },
    store,
    combat: new Combat(sqliteCombat(store), combatPresentation),
    balance, tailer,
    trade: new Trade({
      market: uex, balance, acquireBalance: () => telemetry.touch(),
      context: () => tradeContext(tailer, store), channel: dir.split(/[\\/]/).pop()!.toUpperCase(),
    }),
    controls: new Controls(new BindingsService(dir, dir), new KeySender(dir), getLang),
    wiki: new WikiMissions(dir),
    catalog: new WikiCatalog(dir),
    community: new CommunityContracts(dir, dir),
    uex,
    starmap: new GameStarmap(dir),
    telemetry,
  });
  t.after(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close((err) => err ? reject(err) : resolve()));
    assert.equal(tailer.listenerCount('events'), 0);
    assert.equal(tailer.listenerCount('session'), 0);
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  assert.equal(address.address, '127.0.0.1');
  const host = `127.0.0.1:${address.port}`;
  const url = `http://${host}`;

  const desktop = await fetch(`${url}/api/desktop`);
  assert.equal(desktop.status, 200);
  const info = await desktop.json();
  assert.equal(info.gameDir, dir);
  assert.equal(desktop.headers.get('set-cookie'), null);
  for (const field of ['pairUrl', 'lanUrl', 'qrSvg', 'devices']) assert.equal(field in info, false);

  const foreignHost = await new Promise<number | undefined>((resolve, reject) => {
    const req = request(`${url}/api/desktop`, { headers: { Host: `attacker.example:${address.port}` } }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode));
    });
    req.on('error', reject);
    req.end();
  });
  assert.equal(foreignHost, 403);

  const settings = (origin: string) => fetch(`${url}/api/settings`, {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ lang: 'es' }),
  });
  assert.equal((await settings('https://attacker.example')).status, 403);
  const local = await settings(url);
  assert.equal(local.status, 200);
  assert.deepEqual(await local.json(), { lang: 'es', theme: null });

  // El proxy de desarrollo conserva el Host y Origin de Vite.
  const dev = await new Promise<number | undefined>((resolve, reject) => {
    const req = request(`${url}/api/settings`, {
      method: 'POST',
      headers: { Host: 'localhost:5173', Origin: 'http://localhost:5173', 'Content-Type': 'application/json' },
    }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode));
    });
    req.on('error', reject);
    req.end(JSON.stringify({ lang: 'en' }));
  });
  assert.equal(dev, 200);

  const controller = new AbortController();
  const stream = await fetch(`${url}/api/stream`, { signal: controller.signal });
  assert.equal(stream.status, 200);
  assert.equal(stream.headers.get('content-type'), 'text/event-stream');
  controller.abort();

  await t.test('preferencias: guarda y propaga idioma y tema, sin aceptar cambios inválidos', async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(`${url}/api/stream`, { signal: controller.signal });
      assert.equal(response.status, 200);
      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      async function nextSettings() {
        while (true) {
          const end = buffer.indexOf('\n\n');
          if (end >= 0) {
            const frame = buffer.slice(0, end);
            buffer = buffer.slice(end + 2);
            const data = frame.split('\n').find((line) => line.startsWith('data: '));
            if (data && frame.includes('event: settings\n')) return JSON.parse(data.slice(6));
          } else {
            const chunk = await reader.read();
            assert.equal(chunk.done, false);
            buffer += decoder.decode(chunk.value, { stream: true });
          }
        }
      }
      assert.deepEqual(await nextSettings(), { lang: 'en', theme: null });
      const update = await fetch(`${url}/api/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme: 'Drake' }),
      });
      assert.equal(update.status, 200);
      assert.deepEqual(await nextSettings(), { lang: 'en', theme: 'Drake' });
      assert.deepEqual(await (await fetch(`${url}/api/settings`)).json(), { lang: 'en', theme: 'Drake' });
      await settings(url);
      assert.deepEqual(await nextSettings(), { lang: 'es', theme: 'Drake' });
      for (const body of [{ lang: 'en', theme: 'unknown' }, { theme: ['RSI'] }, { lang: 'fr' }, {}]) {
        const invalid = await fetch(`${url}/api/settings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        assert.equal(invalid.status, 400);
      }
      assert.deepEqual(await (await fetch(`${url}/api/settings`)).json(), { lang: 'es', theme: 'Drake' });
      const automatic = await fetch(`${url}/api/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme: 'Auto' }),
      });
      assert.equal(automatic.status, 200);
      assert.deepEqual(await nextSettings(), { lang: 'es', theme: 'Auto' });
      assert.deepEqual(await (await fetch(`${url}/api/settings`)).json(), { lang: 'es', theme: 'Auto' });
    } finally {
      clearTimeout(timeout);
      controller.abort();
    }
  });
});
