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
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      if (!document.hidden) {
        try {
          const s = await getJson<Snapshot>(debug ? '/api/telemetry?debug=1' : '/api/telemetry');
          if (alive) {
            setSnap((previous) => retainInterrupted && s.link !== 'live'
              ? { ...s, vehicle: s.vehicle ?? previous?.vehicle ?? null }
              : s);
            setFailed(false);
          }
        } catch {
          if (alive) setFailed(true);
        }
      }
      if (alive) timer = setTimeout(poll, debug ? 500 : 250);
    };
    void poll();
    return () => { alive = false; clearTimeout(timer); };
  }, [debug, retainInterrupted]);
  return { snap, failed };
}

export function blockFresh(snap: Snapshot | null, block: string): boolean {
  return (snap?.blocks[block] ?? Infinity) <= 1500;
}

/** Confirmed electrical fields; these are not allocation percentages or IFCS settings. */
export const POWER_INDEX = { plant: 0, engines: 1, weapons: 2, shieldGenerator: 7, shieldEmitter: 8 } as const;
