import { isolate, liveFixture } from './edge-fixture';
import type { Page } from '@playwright/test';

export function telemetry() {
  return {
    link: 'live', port: 2942, hz: 18, frames: 360, lastFrameAgoMs: 50, waitingMs: 0,
    blocks: { actor: 50, vehicle: 50, weapons: 50 },
    actor: {
      health: { current: 85, max: 100 }, oxygen: { current: 92, max: 100 },
      hunger: { current: 22, max: 100 }, thirst: { current: 75, max: 100 },
      bodyTemperature: 36.5, intoxication: 0, heartRate: 80, gravity: 1, pressure: 1,
      locomotion: 3, crewRole: 1, seatName: 'ANVL_Carrack_Expedition_Command_Pilot_Seat',
      uecBalance: 1234567, externalTemperature: -15, radiation: 0.5, breathable: false,
    },
    vehicle: {
      name: 'Carrack', className: 'ANVL_Carrack_Expedition', type: 1,
      annunciators: [1, 4, 6, 1, 1, 2, 1, 1, 1, 1], landed: false, gear: 1, vtol: 1,
      speed: 245, hydrogen: 0.73, quantum: null, gForce: 1.2, gForceMax: 3.5,
      boost: { engaged: false, output: 0, reserves: 0.8 }, altitude: null, radarAltitude: null,
      verticalSpeed: 2.5, atmosphericDensity: null, heading: 120,
      power: [true, true, true, false, true, true, true, true, true], ifcs: [true, false, true],
    },
    weapons: {
      weapons: Array.from({ length: 24 }, (_, i) => ({
        name: `Behring_Experimental_Long_Range_Laser_Cannon_Size_5_Mark_${i + 1}_949464407782`,
        powered: true, ready: i !== 0, inGroup: true,
      })),
      countermeasures: [{ type: 1, amount: 48 }, { type: 2, amount: 4 }],
    },
    debug: {
      raw: { records: Array.from({ length: 80 }, (_, i) => `Telemetry record ${i + 1} with full unabridged value`) },
      rawBytes: 4096, hzHistory: [18, 18, 17], intervalMs: { last: 55, min: 50, max: 60 },
    },
  };
}

export async function telemetryFixture(page: Page, value: unknown = telemetry()) {
  await isolate(page);
  await liveFixture(page);
  await page.route('**/api/telemetry*', route => route.fulfill({ json: value }));
  await page.route('**/api/balance', async route => {
    let receivedAt: string;
    try {
      receivedAt = await page.evaluate(() => new Date().toISOString());
    } catch (error) {
      // A request from the departing document can race with a full navigation.
      if (error instanceof Error && /Execution context was destroyed/.test(error.message)) {
        await route.abort();
        return;
      }
      throw error;
    }
    await route.fulfill({ json: {
      amount: (value as ReturnType<typeof telemetry>).actor?.uecBalance ?? null,
      receivedAt,
      status: (value as ReturnType<typeof telemetry>).actor?.uecBalance == null ? 'unavailable' : 'fresh',
    } });
  });
}
