import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import { createServer, type ServerHttp2Stream } from 'node:http2';
import { GameTelemetry } from '../src/game/telemetry.ts';
import { telemetryRead } from '../src/adapters/telemetry.ts';

test('shared telemetry reads preserve missing, zero and off observations with expiry and recovery', async () => {
  const game = createServer();
  const streams: ServerHttp2Stream[] = [];
  game.on('stream', stream => { streams.push(stream); stream.respond({ ':status': 200 }); });
  game.listen(0, '127.0.0.1');
  await once(game, 'listening');
  const address = game.address();
  assert.ok(address && typeof address !== 'string');
  let now = 1000;
  const source = new GameTelemetry({ ports: [address.port], now: () => now });
  const send = async (bytes: number[]) => {
    const payload = Buffer.from(bytes);
    const header = Buffer.alloc(5);
    header.writeUInt32BE(payload.length, 1);
    const received = once(source, 'frame');
    streams.at(-1)!.write(Buffer.concat([header, payload]));
    await received;
  };
  try {
    assert.equal(telemetryRead(source).vehicle, null);
    await once(game, 'stream');
    // Vehicle without instruments or power.
    await send([26, 5, 18, 3, 10, 1, 65]);
    assert.equal(telemetryRead(source).vehicle?.speed, null);
    assert.deepEqual(telemetryRead(source).vehicle?.power, Array(9).fill(null));
    // Present, empty instrument and power messages encode observed zero/off.
    await send([26, 11, 18, 9, 10, 1, 65, 66, 2, 26, 0, 74, 0]);
    const read = telemetryRead(source, true);
    assert.equal(read.vehicle?.speed, 0);
    assert.deepEqual(read.vehicle?.power, Array(9).fill(false));
    assert.ok(read.debug?.raw);
    assert.equal(streams.length, 1);
    now += 4000;
    assert.equal(telemetryRead(source).link, 'stale');
    assert.equal(telemetryRead(source).vehicle?.speed, 0);
    now += 1;
    await send([26, 11, 18, 9, 10, 1, 65, 66, 2, 26, 0, 74, 0]);
    assert.equal(telemetryRead(source).link, 'live');
    assert.equal(telemetryRead(source).blocks.vehicle, 0);
    const disconnected = once(source, 'disconnected');
    streams.at(-1)!.close();
    await disconnected;
    assert.equal(telemetryRead(source).link, 'off');
    await once(game, 'stream');
    assert.equal(telemetryRead(source).vehicle, null);
    await send([26, 5, 18, 3, 10, 1, 66]);
    assert.equal(telemetryRead(source).vehicle?.name, 'B');
    assert.equal(telemetryRead(source).vehicle?.speed, null);
    assert.equal(streams.length, 2);
  } finally {
    source.stop();
    await new Promise<void>(resolve => game.close(() => resolve()));
  }
});
