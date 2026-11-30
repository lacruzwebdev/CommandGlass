import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, type ServerHttp2Stream } from 'node:http2';
import { test } from 'node:test';
import { startVkb, type HidTransport } from '../src/adapters/vkb.ts';
import { GameTelemetry } from '../src/game/telemetry.ts';

test('a unique VKB recovers the current vehicle after removal, ambiguity and access failure', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const game = createServer();
  game.on('stream', stream => stream.respond({ ':status': 200 }));
  game.listen(0, '127.0.0.1');
  await once(game, 'listening');
  const addr = game.address();
  assert.ok(addr && typeof addr !== 'string');
  const source = new GameTelemetry({ ports: [addr.port] });
  const connected = once(game, 'stream', { signal: t.signal });
  const events: string[] = [];
  let paths: string[] = [];
  let denied = false;
  const hid: HidTransport = {
    devices: () => paths.map(path => ({ path, vendorId: 0x231d, productId: 0x0205, product: 'EVO L SEM' })),
    open(path) {
      if (denied) throw new Error('access denied');
      return {
        sendFeatureReport(report) {
          const offset = report.findIndex((led, i) => i >= 8 && i % 4 === 0 && led === 17);
          assert.ok(offset >= 8);
          events.push(`${path}:flaps=${report.readUIntLE(offset + 1, 3)}`);
        },
        close() { events.push(`${path}:closed`); },
      };
    },
  };
  const stop = startVkb(source, hid);
  try {
    paths = ['left'];
    t.mock.timers.tick(500);
    assert.deepEqual(events.splice(0), ['left:flaps=262144']);
    const [stream] = await connected as [ServerHttp2Stream];
    const frame = once(source, 'frame', { signal: t.signal });
    stream.write(Buffer.from([0, 0, 0, 0, 10, 26, 8, 18, 6, 66, 4, 10, 2, 16, 3]));
    await frame;
    assert.deepEqual(events.splice(0), ['left:flaps=262200']);
    paths = [];
    t.mock.timers.tick(500);
    paths = ['returned'];
    t.mock.timers.tick(500);
    assert.deepEqual(events.splice(0), ['left:closed', 'returned:flaps=262200']);
    paths.push('second');
    t.mock.timers.tick(500);
    assert.deepEqual(events.splice(0), ['returned:closed']);
    paths = ['second'];
    denied = true;
    t.mock.timers.tick(500);
    assert.deepEqual(events, []);
    denied = false;
    t.mock.timers.tick(500);
    assert.deepEqual(events.splice(0), ['second:flaps=262200']);
    stop();
    assert.deepEqual(events, ['second:flaps=262144', 'second:closed']);
  } finally {
    stop();
    source.stop();
    game.close();
  }
});
