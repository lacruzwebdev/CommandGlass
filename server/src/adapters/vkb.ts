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
  let path: string | undefined;
  let release: (() => void) | undefined;
  let previous: number | undefined;
  let gear = 0;
  function close() {
    release?.();
    release = undefined;
    try { device?.close(); } catch { /* The device may already be gone. */ }
    device = undefined;
    previous = undefined;
    path = undefined;
  }
  function write(gear: number, force = false) {
    const moving = gear === 2 || gear === 4;
    const green = moving || gear === 3 ? 7 : 0;
    const mode = moving ? 3 : 1;
    const value = (mode << 18) | (green << 3);
    if (!device || (!force && value === previous)) return;
    device.sendFeatureReport(featureReport([17, 18, 19].map(led => ({ led, value }))));
    previous = value;
  }
  function update(next: number) {
    if (next === gear) return;
    gear = next;
    if (device) refresh();
  }
  function frame({ vehicle }: TelemetryFrame) {
    if (vehicle) update(vehicle.gear);
  }
  function disconnected() { update(0); }
  function uniquePath() {
    const matches = hid.devices().filter(d =>
      d.vendorId === 0x231d && d.productId === 0x0205 && d.product?.includes('EVO L SEM'));
    return matches.length === 1 ? matches[0]?.path : undefined;
  }
  function refresh() {
    try {
      const next = uniquePath();
      if (path !== next) {
        close();
        if (!next) return;
        device = hid.open(next);
        path = next;
        release = source.retain();
      }
      write(gear);
    } catch { close(); }
  }
  source.on('frame', frame);
  source.on('disconnected', disconnected);
  refresh();
  const poll = setInterval(refresh, 500);
  poll.unref();
  return () => {
    clearInterval(poll);
    source.off('frame', frame);
    source.off('disconnected', disconnected);
    try {
      if (device && path === uniquePath()) write(0, true);
    } catch { /* Best effort if unplugged or hidden during shutdown. */ }
    close();
  };
}
