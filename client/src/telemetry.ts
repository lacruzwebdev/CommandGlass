import { useEffect, useState } from 'react';
import { getJson } from './live.tsx';

// Read-only mirror of server/src/game/telemetry.ts.
export interface Vital { current: number; max: number }
export interface Actor {
  health: Vital; oxygen: Vital; hunger: Vital; thirst: Vital;
  bodyTemperature: number; intoxication: number; heartRate: number;
  gravity: number; pressure: number; locomotion: number; crewRole: number;
  seatName: string; uecBalance: number | null; externalTemperature: number;
  radiation: number; breathable: boolean;
}
export interface Vehicle {
  name: string; className: string; type: number; annunciators: number[];
  landed: boolean; gear: number; vtol: number; speed: number;
  hydrogen: number; quantum: number | null; gForce: number; gForceMax: number;
  boost: { engaged: boolean; output: number; reserves: number };
  altitude: number | null; radarAltitude: number | null; verticalSpeed: number;
  atmosphericDensity: number | null; heading: number; power: boolean[]; ifcs: boolean[];
}
export interface Weapons {
  weapons: { name: string; powered: boolean; ready: boolean; inGroup: boolean }[];
  countermeasures: { type: number; amount: number }[];
}
export type Link = 'off' | 'waiting' | 'live' | 'stale';
export interface Snapshot {
  link: Link; port: number | null; hz: number; frames: number;
  lastFrameAgoMs: number | null; waitingMs: number | null;
  blocks: Record<string, number | null>;
  actor: Actor | null; vehicle: Vehicle | null; weapons: Weapons | null;
  debug?: {
    raw: Record<string, unknown> | null; rawBytes: number; hzHistory: number[];
    intervalMs: { last: number | null; min: number | null; max: number | null };
  };
}

/** Poll only while mounted and visible. A failed read retains the last snapshot. */
export function useTelemetry(debug = false, retainInterrupted = false) {
  const [reading, setReading] = useState<{ snap: Snapshot; at: number } | null>(null);
  const [, tick] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    let controller: AbortController | undefined;
    const clock = setInterval(() => tick(value => value + 1), 250);
    const visibility = () => { if (document.hidden) controller?.abort(); };
    document.addEventListener('visibilitychange', visibility);
    const poll = async () => {
      if (!document.hidden) {
        controller = new AbortController();
        const timeout = setTimeout(() => controller?.abort(), 2000);
        try {
          const s = await getJson<Snapshot>(debug ? '/api/telemetry?debug=1' : '/api/telemetry', controller.signal);
          if (alive) {
            setReading((previous) => ({
              snap: retainInterrupted && (s.link !== 'live' || !blockFresh(s, 'vehicle'))
                ? { ...s, vehicle: s.vehicle ?? previous?.snap.vehicle ?? null } : s,
              at: performance.now(),
            }));
            setFailed(false);
          }
        } catch {
          if (alive) setFailed(true);
        } finally {
          clearTimeout(timeout);
          controller = undefined;
        }
      }
      if (alive) timer = setTimeout(poll, debug ? 500 : 250);
    };
    void poll();
    return () => {
      alive = false;
      clearTimeout(timer);
      clearInterval(clock);
      controller?.abort();
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [debug, retainInterrupted]);
  const elapsed = reading ? performance.now() - reading.at : 0;
  const age = (value: number | null) => value == null ? null : value + elapsed;
  const snap = reading ? {
    ...reading.snap,
    blocks: Object.fromEntries(Object.entries(reading.snap.blocks).map(([key, value]) => [key, age(value)])),
    lastFrameAgoMs: age(reading.snap.lastFrameAgoMs),
  } : null;
  return { snap, failed };
}

export function blockFresh(snap: Snapshot | null, block: string): boolean {
  return (snap?.blocks[block] ?? Infinity) <= 1500;
}

/** Confirmed electrical fields; these are not allocation percentages or IFCS settings. */
export const POWER_INDEX = { plant: 0, engines: 1, weapons: 2, shieldGenerator: 7, shieldEmitter: 8 } as const;

// Confirmed numeric states shared by Telemetry and MFD; callers own missing presentation.
export const GEAR: Record<number, [string, string]> = { 1: ['Tren recogido', 'Gear up'], 2: ['Tren bajando', 'Gear lowering'], 3: ['Tren fuera', 'Gear down'], 4: ['Tren subiendo', 'Gear raising'] };
export const VTOL: Record<number, [string, string]> = { 1: ['VTOL recogida', 'VTOL retracted'], 2: ['VTOL desplegándose', 'VTOL deploying'], 3: ['VTOL desplegada', 'VTOL deployed'], 4: ['VTOL recogiéndose', 'VTOL retracting'] };
