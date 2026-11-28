import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { getJson } from './live.tsx';
import type { TelemetrySnapshot as Snapshot } from './telemetry-types.ts';
export type { Actor, Vehicle, Weapons, Vital, Link, TelemetrySnapshot as Snapshot } from './telemetry-types.ts';

// One acquisition loop per client instance, shared by Telemetry, MFD and Auto.
const consumers = new Map<symbol, boolean>();
const listeners = new Set<() => void>();
let state: { snap: Snapshot | null; failed: boolean; acquiredAt: number } = { snap: null, failed: false, acquiredAt: 0 };
let timer: ReturnType<typeof setTimeout> | undefined;
let controller: AbortController | undefined;
let running = false;
let generation = 0;

async function poll() {
  timer = undefined;
  if (!consumers.size || running) return;
  running = true;
  const current = generation;
  const debug = [...consumers.values()].some(Boolean);
  if (!document.hidden) {
    const request = new AbortController();
    controller = request;
    const timeout = setTimeout(() => request.abort(), 2000);
    try {
      const acquiredAt = performance.now();
      const snap = await getJson<Snapshot>(debug ? '/api/telemetry?debug=1' : '/api/telemetry', request.signal);
      if (current !== generation) return;
      if (consumers.size) state = { snap, failed: false, acquiredAt };
    } catch {
      if (current !== generation) return;
      if (consumers.size) state = { ...state, failed: true };
    } finally {
      clearTimeout(timeout);
      if (controller === request) controller = undefined;
    }
    for (const listener of listeners) listener();
  }
  running = false;
  if (consumers.size) timer = setTimeout(poll, debug ? 500 : 250);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const getSnapshot = () => state;
const onVisibility = () => { if (document.hidden) controller?.abort(); };

export function useTelemetry(enabled = true, debug = false, retainInterrupted = false) {
  const value = useSyncExternalStore(subscribe, getSnapshot);
  const retained = useRef<Snapshot['vehicle']>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const id = Symbol();
    consumers.set(id, debug);
    document.addEventListener('visibilitychange', onVisibility);
    const clock = setInterval(() => tick(n => n + 1), 250);
    if (!running && timer === undefined) void poll();
    return () => {
      clearInterval(clock);
      consumers.delete(id);
      if (!consumers.size) {
        generation++;
        running = false;
        controller?.abort();
        controller = undefined;
        clearTimeout(timer);
        timer = undefined;
        document.removeEventListener('visibilitychange', onVisibility);
        state = { snap: null, failed: false, acquiredAt: 0 };
      }
    };
  }, [enabled, debug]);
  const elapsed = value.snap ? performance.now() - value.acquiredAt : 0;
  const age = (n: number | null) => n == null ? null : n + elapsed;
  const snap = value.snap ? {
    ...value.snap,
    blocks: Object.fromEntries(Object.entries(value.snap.blocks).map(([key, n]) => [key, age(n)])),
    lastFrameAgoMs: age(value.snap.lastFrameAgoMs),
  } : null;
  if (snap && (snap.vehicle || (snap.link === 'live' && blockFresh(snap, 'vehicle')))) retained.current = snap.vehicle;
  if (retainInterrupted && snap && (snap.link !== 'live' || !blockFresh(snap, 'vehicle'))) {
    snap.vehicle ??= retained.current;
  }
  return { ...value, snap };
}

export function blockFresh(snap: Snapshot | null, block: string): boolean {
  return (snap?.blocks[block] ?? Infinity) <= 1500;
}

/** Confirmed electrical fields; these are not allocation percentages or IFCS settings. */
export const POWER_INDEX = { plant: 0, engines: 1, weapons: 2, shieldGenerator: 7, shieldEmitter: 8 } as const;
export const GEAR: Record<number, [string, string]> = { 1: ['Tren recogido', 'Gear up'], 2: ['Tren bajando', 'Gear lowering'], 3: ['Tren fuera', 'Gear down'], 4: ['Tren subiendo', 'Gear raising'] };
export const VTOL: Record<number, [string, string]> = { 1: ['VTOL recogida', 'VTOL retracted'], 2: ['VTOL desplegándose', 'VTOL deploying'], 3: ['VTOL desplegada', 'VTOL deployed'], 4: ['VTOL recogiéndose', 'VTOL retracting'] };
