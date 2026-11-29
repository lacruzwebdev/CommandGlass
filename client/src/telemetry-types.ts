/** Client mirror of the existing /api/telemetry contract (server/src/game/telemetry.ts). */
export interface Vital {
  current: number;
  max: number;
}

export interface Actor {
  health: Vital;
  oxygen: Vital;
  hunger: Vital;
  thirst: Vital;
  bodyTemperature: number;
  intoxication: number;
  heartRate: number;
  gravity: number;
  pressure: number;
  locomotion: number;
  crewRole: number;
  seatName: string;
  uecBalance: number | null;
  externalTemperature: number;
  radiation: number;
  breathable: boolean;
}

export interface Vehicle {
  name: string;
  className: string;
  type: number;
  annunciators: number[];
  landed: boolean;
  gear: number;
  vtol: number;
  speed: number | null;
  hydrogen: number | null;
  quantum: number | null;
  gForce: number;
  gForceMax: number;
  boost: { engaged: boolean; output: number; reserves: number };
  altitude: number | null;
  radarAltitude: number | null;
  verticalSpeed: number;
  atmosphericDensity: number | null;
  heading: number | null;
  power: (boolean | null)[];
  ifcs: boolean[];
}

export interface Weapons {
  weapons: { name: string; powered: boolean; ready: boolean; inGroup: boolean }[];
  countermeasures: { type: number; amount: number }[];
}

export type Link = 'off' | 'waiting' | 'live' | 'stale';

export interface TelemetrySnapshot {
  balance: import('../../shared/balance.ts').Balance;
  link: Link;
  port: number | null;
  hz: number;
  frames: number;
  lastFrameAgoMs: number | null;
  waitingMs: number | null;
  blocks: Record<string, number | null>;
  actor: Actor | null;
  vehicle: Vehicle | null;
  weapons: Weapons | null;
  debug?: {
    raw: Record<string, unknown> | null;
    rawBytes: number;
    hzHistory: number[];
    intervalMs: { last: number | null; min: number | null; max: number | null };
  };
}
