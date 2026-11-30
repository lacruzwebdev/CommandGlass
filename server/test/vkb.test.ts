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
      isConnected: () => true,
      sendFeatureReport: report => { writes.push({ path, report: Buffer.from(report) }); },
      close() {},
    }),
  };
  return { hid, writes };
}

function checkReport(report: Buffer) {
  assert.equal(report.length, 129);
  assert.deepEqual([...report.subarray(0, 3)], [0x59, 0xa5, 0x0a]);
  const count = report[7]!;
  assert.equal(count, 8);
  let crc = 0xffff;
  for (const byte of report.subarray(5, 5 + 3 * (count + 1))) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? (crc >>> 1) ^ 0xa001 : crc >>> 1;
  }
  assert.equal(report.readUInt16LE(3), crc);
  assert.equal(report[8 + (count - 1) * 4], 0x80);
  assert.ok(report.subarray(9 + (count - 1) * 4).every(byte => byte === 0));
}

function checkFlaps(report: Buffer, color: number, mode: number) {
  for (const [index, led] of [17, 18, 19].entries()) {
    const offset = 8 + index * 4;
    assert.deepEqual([...report.subarray(offset, offset + 4)], [led, color, 0, mode]);
  }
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
      for (const { report } of writes) checkReport(report);
    }
  }
});

test('FLAPS, power and QDRV follow the shared game stream beyond reader idle time without an MFD', { timeout: 5000 }, async t => {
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
    function sendVehicle(gear?: number, power: number[] = [], qdrv?: number) {
      const state = [
        ...(gear === undefined ? [] : [66, 4, 10, 2, 16, gear]),
        ...(power.length ? [74, power.length, ...power] : []),
        ...(qdrv === undefined ? [] : [58, 2, 48, qdrv]),
      ];
      return send([26, state.length + 2, 18, state.length, ...state]);
    }
    async function send(bytes: number[]) {
      const received = once(source, 'frame', { signal: t.signal });
      streams.at(-1)!.write(Buffer.from([0, 0, 0, 0, bytes.length, ...bytes]));
      await received;
    }
    for (const gear of [1, 2, 4, 3, 3, 9, 4, 1, 3, undefined]) await sendVehicle(gear);
    assert.equal(streams.length, 1);
    const expected = [[0, 4], [56, 12], [56, 4], [0, 4], [56, 12], [0, 4], [56, 4], [0, 4]] as const;
    assert.equal(writes.length, expected.length);
    for (const [i, [green, mode]] of expected.entries()) checkFlaps(writes[i]!.report, green, mode);
    const powerCases = [
      { fields: [24, 1], lights: [56, 0, 0] },
      { fields: [24, 1, 16, 1], lights: [56, 56, 0] },
      { fields: [24, 0, 16, 1, 64, 1], lights: [0, 56, 56] },
      { fields: [64, 1], lights: [0, 0, 56] },
      { fields: [], lights: [0, 0, 0] },
    ];
    for (const { fields, lights } of powerCases) {
      const before: number = writes.length;
      await sendVehicle(3, fields);
      await sendVehicle(3, fields);
      assert.equal(writes.length, before + 1);
      const report = writes.at(-1)!.report;
      checkFlaps(report, 56, 4);
      assert.deepEqual([...report.subarray(20, 32)], [
        14, lights[0], 0, 4, 15, lights[1], 0, 4, 16, lights[2], 0, 4,
      ]);
    }
    // Switch engines on with QDRV, then keep power and FLAPS steady through all RGB modes.
    for (const [qdrv, rgb, mode, changed] of [
      [1, 448, 4, true], [2, 56, 4, true], [3, 31, 12, true], [5, 31, 12, false],
      [4, 31, 4, true], [6, 31, 4, false], [9, 0, 4, true], [1, 448, 4, true],
      [undefined, 0, 4, true],
    ] as const) {
      const before: number = writes.length;
      await sendVehicle(3, [16, 1], qdrv);
      assert.equal(writes.length, before + Number(changed));
      const report = writes.at(-1)!.report;
      checkFlaps(report, 56, 4);
      assert.deepEqual([...report.subarray(20, 32)], [14, 0, 0, 4, 15, 56, 0, 4, 16, 0, 0, 4]);
      assert.equal(report[32], 10);
      assert.equal(report.readUInt16LE(33), rgb);
      assert.equal(report[35], mode);
    }
    for (const actorFrame of [true, false]) {
      await sendVehicle(3);
      t.mock.timers.tick(1200);
      await sendVehicle(3); // An unchanged observation starts a fresh validity period.
      const lit: number = writes.length;
      t.mock.timers.tick(1999);
      if (actorFrame) await send([50, 0]);
      assert.equal(writes.length, lit);
      checkFlaps(writes.at(-1)!.report, 56, 4);
      t.mock.timers.tick(1);
      assert.equal(writes.length, lit + 1);
      checkFlaps(writes.at(-1)!.report, 0, 4);
    }
    await sendVehicle(3, [24, 1, 16, 1, 64, 1], 1);
    await send([26, 0]); // Present vehicle block without vehicle state.
    assert.deepEqual(writes.at(-1)!.report.subarray(8, 36), writes[0]!.report.subarray(8, 36));
    await sendVehicle(3);
    t.mock.timers.tick(100);
    const disconnected = once(source, 'disconnected', { signal: t.signal });
    streams.at(-1)!.end();
    await disconnected;
    checkFlaps(writes.at(-1)!.report, 0, 4);
    const reconnected = once(game, 'stream', { signal: t.signal });
    t.mock.timers.tick(4000);
    await reconnected;
    await sendVehicle(2);
    checkFlaps(writes.at(-1)!.report, 56, 12);
    for (const { report } of writes) checkReport(report);
  } finally {
    stop();
    source.stop();
    game.close();
  }
});
