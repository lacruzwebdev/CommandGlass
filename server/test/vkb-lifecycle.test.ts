import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, type ServerHttp2Stream } from 'node:http2';
import { test } from 'node:test';
import { startVkb, type HidTransport } from '../src/adapters/vkb.ts';
import { GameTelemetry } from '../src/game/telemetry.ts';

test('a unique VKB restores the active telemetry vehicle indicators after removal, ambiguity and access failure', { timeout: 5000 }, async t => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  const game = createServer();
  game.on('stream', stream => stream.respond({ ':status': 200 }));
  game.listen(0, '127.0.0.1');
  await once(game, 'listening');
  const addr = game.address();
  assert.ok(addr && typeof addr !== 'string');
  const source = new GameTelemetry({ ports: [addr.port] });
  const events: string[] = [];
  const reports: Buffer[] = [];
  let paths: string[] = [];
  let denied = false;
  let connection = 0;
  const hid: HidTransport = {
    devices: () => paths.map(path => ({ path, vendorId: 0x231d, productId: 0x0205, product: 'EVO L SEM' })),
    open(path) {
      if (denied) throw new Error('access denied');
      const opened = connection;
      return {
        isConnected: () => opened === connection,
        sendFeatureReport(report) {
          reports.push(Buffer.from(report));
          const offset = report.findIndex((led, i) => i >= 8 && i % 4 === 0 && led === 17);
          assert.ok(offset >= 8);
          events.push(`${path}:flaps(rgb=${report.readUInt16LE(offset + 1)},mode=${report[offset + 3]})`);
        },
        close() { events.push(`${path}:closed`); },
      };
    },
  };
  const stop = startVkb(source, hid);
  try {
    paths = ['left'];
    t.mock.timers.tick(500);
    assert.deepEqual(events.splice(0), ['left:flaps(rgb=0,mode=4)']);
    const [stream] = await once(game, 'stream', { signal: t.signal }) as [ServerHttp2Stream];
    const frame = once(source, 'frame', { signal: t.signal });
    const vehicle = [66, 4, 10, 2, 16, 3, 74, 6, 24, 1, 16, 1, 64, 1, 58, 2, 48, 1];
    const vehicleFrame = Buffer.from([0, 0, 0, 0, vehicle.length + 4, 26, vehicle.length + 2, 18, vehicle.length, ...vehicle]);
    stream.write(vehicleFrame);
    await frame;
    assert.deepEqual(events.splice(0), ['left:flaps(rgb=56,mode=4)']);
    paths = [];
    t.mock.timers.tick(500);
    paths = ['returned'];
    t.mock.timers.tick(500);
    assert.deepEqual(events.splice(0), ['left:closed', 'returned:flaps(rgb=56,mode=4)']);
    paths.push('second');
    t.mock.timers.tick(500);
    assert.deepEqual(events.splice(0), ['returned:closed']);
    paths = ['second'];
    denied = true;
    t.mock.timers.tick(500);
    assert.deepEqual(events, []);
    denied = false;
    t.mock.timers.tick(500);
    // The last observation expired while access was denied.
    assert.deepEqual(events.splice(0), ['second:flaps(rgb=0,mode=4)']);
    const nextFrame = once(source, 'frame', { signal: t.signal });
    stream.write(vehicleFrame);
    await nextFrame;
    assert.deepEqual(events.splice(0), ['second:flaps(rgb=56,mode=4)']);
    connection++; // Replugged between polls; enumeration still returns the same path.
    t.mock.timers.tick(500);
    assert.deepEqual(events.splice(0), ['second:closed', 'second:flaps(rgb=56,mode=4)']);
    assert.deepEqual(reports.at(-1)!.subarray(8, 36), reports.at(-2)!.subarray(8, 36));
    t.mock.timers.tick(500);
    assert.deepEqual(events, []);
    stop();
    assert.deepEqual(events, ['second:flaps(rgb=0,mode=4)', 'second:closed']);
    const final = reports.at(-1)!;
    assert.equal(final[7], 8);
    assert.deepEqual([...final.subarray(8, 36)], [
      17, 0, 0, 4, 18, 0, 0, 4, 19, 0, 0, 4, 14, 0, 0, 4,
      15, 0, 0, 4, 16, 0, 0, 4, 10, 0, 0, 4,
    ]);
  } finally {
    stop();
    source.stop();
    game.close();
  }
});
