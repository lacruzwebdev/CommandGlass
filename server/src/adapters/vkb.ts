import { randomFillSync } from 'node:crypto';
import type { GameTelemetry, TelemetryFrame } from '../game/telemetry.ts';

interface HidDevice {
  sendFeatureReport(report: Buffer): void;
  close(): void;
}
export interface HidTransport {
  devices(): { vendorId: number; productId: number; product?: string; path?: string }[];
  open(path: string): HidDevice;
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

export function startVkb(source: GameTelemetry, hid: HidTransport): () => void {
  let device: HidDevice | undefined;
  let release: (() => void) | undefined;
  let previous: number | undefined;
  let expiry: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(expiry);
    source.off('frame', frame);
    source.off('disconnected', disconnected);
    release?.();
    try { device?.close(); } catch { /* The device may already be gone. */ }
    device = undefined;
  };
  function update(gear: number) {
    const moving = gear === 2 || gear === 4;
    const green = moving || gear === 3 ? 7 : 0;
    const mode = moving ? 3 : 1;
    const value = (mode << 18) | (green << 3);
    if (!device || value === previous) return;
    try {
      device.sendFeatureReport(featureReport([17, 18, 19].map(led => ({ led, value }))));
      previous = value;
    } catch { stop(); }
  }
  function frame({ vehicle }: TelemetryFrame) {
    if (!vehicle) return;
    clearTimeout(expiry);
    expiry = setTimeout(disconnected, 2000);
    expiry.unref();
    update(vehicle.gear);
  }
  function disconnected() {
    clearTimeout(expiry);
    update(0);
  }
  try {
    const matches = hid.devices().filter(d =>
      d.vendorId === 0x231d && d.productId === 0x0205 && d.product?.includes('EVO L SEM'));
    if (matches.length === 1 && matches[0]?.path) {
      device = hid.open(matches[0].path);
      source.on('frame', frame);
      source.on('disconnected', disconnected);
      release = source.retain();
      update(0);
    }
  } catch { stop(); }
  return stop;
}
