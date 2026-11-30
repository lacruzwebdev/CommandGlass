import { randomFillSync } from 'node:crypto';
import type { GameTelemetry, TelemetryFrame } from '../game/telemetry.ts';

interface HidDevice {
  isConnected(): boolean;
  sendFeatureReport(report: Buffer): void;
  close(): void;
}
export interface HidTransport {
  devices(): { vendorId: number; productId: number; product?: string; path?: string }[];
  open(path: string): HidDevice;
}

export const evoLeftSem = { vendorId: 0x231d, productId: 0x0205 };

// Each RGB channel is three bits; the VKB stores red in the lowest bits.
const steady = 1 << 18;
const blinking = 3 << 18;
const green = 7 << 3;
const blue = 7 << 6;
const amber = (3 << 3) | 7;
const vehicleBlock = 3;
const gearState = { lowering: 2, extended: 3, raising: 4 };
const annunciatorState = { nominal: 1, off: 2, minorFlashing: 3, minorOn: 4, majorFlashing: 5, majorOn: 6 };
const qdrvIndex = 5;
const qdrvLed = 10;
const flapsLeds = [17, 18, 19];
const powerLights = {
  weapons: { led: 14, index: 2 },
  engines: { led: 15, index: 1 },
  shieldGenerators: { led: 16, index: 7 },
};

function qdrvValue(state: number | undefined) {
  switch (state) {
    case annunciatorState.nominal: return steady | blue;
    case annunciatorState.off: return steady | green;
    case annunciatorState.minorFlashing: case annunciatorState.majorFlashing: return blinking | amber;
    case annunciatorState.minorOn: case annunciatorState.majorOn: return steady | amber;
    default: return steady;
  }
}

function featureReport(entries: readonly { led: number; value: number }[]) {
  const report = Buffer.alloc(129);
  report.set([0x59, 0xa5, 0x0a]);
  randomFillSync(report, 5, 2);
  const count = entries.length + 1; // includes the terminator
  report[7] = count;
  entries.forEach(({ led, value }, index) => {
    const offset = 8 + index * 4;
    report[offset] = led;
    report.writeUIntLE(value, offset + 1, 3);
  });
  report[8 + entries.length * 4] = 0x80;
  let crc = 0xffff;
  // The VKB checksum covers three bytes per item, even though each entry occupies four.
  for (const byte of report.subarray(5, 5 + (count + 1) * 3)) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xa001 : 0);
  }
  report.writeUInt16LE(crc, 3);
  return report;
}

function indicators(vehicle: TelemetryFrame['vehicle']) {
  const gear = vehicle?.gear;
  const moving = gear === gearState.lowering || gear === gearState.raising;
  const value = moving ? blinking | green : gear === gearState.extended ? steady | green : steady;
  const entries = flapsLeds.map(led => ({ led, value }));
  for (const { led, index } of Object.values(powerLights)) {
    entries.push({ led, value: steady | (vehicle?.power[index] ? green : 0) });
  }
  entries.push({ led: qdrvLed, value: qdrvValue(vehicle?.annunciators[qdrvIndex]) });
  return entries;
}

export function startVkb(source: GameTelemetry, hid: HidTransport): () => void {
  let device: HidDevice | undefined;
  let path: string | undefined;
  let release: (() => void) | undefined;
  const off = indicators(null);
  let current = off;
  let previous: typeof current | undefined;
  let expiry: ReturnType<typeof setTimeout> | undefined;
  function close() {
    release?.();
    release = undefined;
    try { device?.close(); } catch { /* The device may already be gone. */ }
    device = undefined;
    previous = undefined;
    path = undefined;
  }
  function update(next: typeof current) {
    if (next.every((entry, i) => entry.value === current[i]?.value)) return;
    current = next;
    if (device) refresh();
  }
  function frame({ vehicle, blocks }: TelemetryFrame) {
    if (!blocks.includes(vehicleBlock)) return;
    clearTimeout(expiry);
    expiry = setTimeout(disconnected, 2000);
    expiry.unref();
    update(indicators(vehicle));
  }
  function disconnected() {
    clearTimeout(expiry);
    update(off);
  }
  function uniquePath() {
    const matches = hid.devices().filter(d =>
      d.vendorId === evoLeftSem.vendorId && d.productId === evoLeftSem.productId && d.product?.includes('EVO L SEM'));
    return matches.length === 1 ? matches[0]?.path : undefined;
  }
  function refresh(checkConnection = false) {
    try {
      const next = uniquePath();
      if (path !== next || (checkConnection && device && !device.isConnected())) {
        close();
        if (!next) return;
        device = hid.open(next);
        path = next;
        release = source.retain();
      }
      if (device && current !== previous) {
        device.sendFeatureReport(featureReport(current));
        previous = current;
      }
    } catch { close(); }
  }
  source.on('frame', frame);
  source.on('disconnected', disconnected);
  refresh();
  const poll = setInterval(() => refresh(true), 500);
  poll.unref();
  return () => {
    clearInterval(poll);
    clearTimeout(expiry);
    source.off('frame', frame);
    source.off('disconnected', disconnected);
    try {
      if (device && path === uniquePath()) device.sendFeatureReport(featureReport(off));
    } catch { /* Best effort if unplugged or hidden during shutdown. */ }
    close();
  };
}
