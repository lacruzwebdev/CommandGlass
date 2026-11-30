import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import { createServer, type ServerHttp2Stream } from 'node:http2';
import { GameTelemetry } from '../src/game/telemetry.ts';
import { startVkb, type HidTransport } from '../src/adapters/vkb.ts';

const left = { path: 'left', vendorId: 0x231d, productId: 0x0205, product: 'VKB Gladiator EVO L SEM' };
const other = [
  { ...left, path: 'right', product: 'VKB Gladiator EVO R' },
  { ...left, path: 'other-model', productId: 1 },
  { ...left, path: 'other-vendor', vendorId: 1 },
];

function fakeHid(devices: ReturnType<HidTransport['devices']>) {
  const writes: { path: string; report: Buffer }[] = [];
  const hid: HidTransport = {
    devices: () => devices,
    open: path => ({
      sendFeatureReport: report => { writes.push({ path, report: Buffer.from(report) }); },
      close() {},
    }),
  };
  return { hid, writes };
}

function checkFlaps(report: Buffer, color: number, mode: number) {
  assert.equal(report.length, 129);
  assert.deepEqual([...report.subarray(0, 3)], [0x59, 0xa5, 0x0a]);
  const count = report[7]!;
  assert.equal(count, 4);
  let crc = 0xffff;
  for (const byte of report.subarray(5, 5 + 3 * (count + 1))) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? (crc >>> 1) ^ 0xa001 : crc >>> 1;
  }
  assert.equal(report.readUInt16LE(3), crc);
  for (const [index, led] of [17, 18, 19].entries()) {
    const offset = 8 + index * 4;
    assert.deepEqual([...report.subarray(offset, offset + 4)], [led, color, 0, mode]);
  }
  assert.equal(report[20], 0x80);
  assert.ok(report.subarray(21).every(byte => byte === 0));
}

test('only a unique EVO L SEM receives initial FLAPS off', () => {
  for (const { devices, recipients } of [
    { devices: [], recipients: [] },
    { devices: other, recipients: [] },
    { devices: [left, { ...left, path: 'second' }], recipients: [] },
    { devices: [...other, left], recipients: ['left'] },
  ]) {
    const source = new GameTelemetry({ ports: [] });
    const { hid, writes } = fakeHid(devices);
    const stop = startVkb(source, hid);
    try {
      assert.deepEqual(writes.map(write => write.path), recipients);
      if (writes[0]) checkFlaps(writes[0].report, 0, 4);
    } finally {
      stop();
      source.stop();
    }
  }
});

test('FLAPS follows the shared game stream beyond reader idle time without an MFD', { timeout: 5000 }, async t => {
  let now = 1000;
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  const game = createServer();
  const streams: ServerHttp2Stream[] = [];
  game.on('stream', stream => { streams.push(stream); stream.respond({ ':status': 200 }); });
  game.listen(0, '127.0.0.1');
  await once(game, 'listening');
  const address = game.address();
  assert.ok(address && typeof address !== 'string');
  const source = new GameTelemetry({ ports: [address.port], now: () => now });
  const connected = once(game, 'stream', { signal: t.signal });
  const { hid, writes } = fakeHid([left]);
  const stop = startVkb(source, hid);
  try {
    assert.equal(writes.length, 1);
    await connected;
    // Even when the reader performs its next idle check, this stream remains in use.
    now += 60_000;
    t.mock.timers.tick(60_000);
    async function send(bytes: number[]) {
      const received = once(source, 'frame', { signal: t.signal });
      streams.at(-1)!.write(Buffer.from([0, 0, 0, 0, bytes.length, ...bytes]));
      await received;
    }
    function sendGear(gear?: number) {
      return send(gear === undefined ? [26, 2, 18, 0] : [26, 8, 18, 6, 66, 4, 10, 2, 16, gear]);
    }
    for (const gear of [1, 2, 4, 3, 3, 9, 4, 1, 3, undefined]) await sendGear(gear);
    assert.equal(streams.length, 1);
    const expected = [[0, 4], [56, 12], [56, 4], [0, 4], [56, 12], [0, 4], [56, 4], [0, 4]] as const;
    assert.equal(writes.length, expected.length);
    for (const [i, [green, mode]] of expected.entries()) checkFlaps(writes[i]!.report, green, mode);
    for (const actorFrame of [true, false]) {
      await sendGear(3);
      t.mock.timers.tick(1200);
      await sendGear(3); // An unchanged observation starts a fresh validity period.
      const lit = writes.length;
      t.mock.timers.tick(1999);
      if (actorFrame) await send([50, 0]);
      assert.equal(writes.length, lit);
      checkFlaps(writes.at(-1)!.report, 56, 4);
      t.mock.timers.tick(1);
      assert.equal(writes.length, lit + 1);
      checkFlaps(writes.at(-1)!.report, 0, 4);
    }
    await sendGear(3);
    t.mock.timers.tick(100);
    const disconnected = once(source, 'disconnected', { signal: t.signal });
    streams.at(-1)!.end();
    await disconnected;
    checkFlaps(writes.at(-1)!.report, 0, 4);
    const reconnected = once(game, 'stream', { signal: t.signal });
    t.mock.timers.tick(4000);
    await reconnected;
    await sendGear(2);
    checkFlaps(writes.at(-1)!.report, 56, 12);
  } finally {
    stop();
    source.stop();
    game.close();
  }
});
