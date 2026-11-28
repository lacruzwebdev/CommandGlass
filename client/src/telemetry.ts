import { useEffect, useSyncExternalStore } from 'react';
import { getJson } from './live.tsx';
import type { TelemetrySnapshot } from './telemetry-types.ts';

// One acquisition loop per client instance, shared by the view and Auto.
const consumers = new Map<symbol, boolean>();
const listeners = new Set<() => void>();
let state: { snap: TelemetrySnapshot | null; failed: boolean; acquiredAt: number } = { snap: null, failed: false, acquiredAt: 0 };
let timer: ReturnType<typeof setTimeout> | undefined;
let running = false;
let generation = 0;

async function poll() {
  timer = undefined;
  if (!consumers.size || running) return;
  running = true;
  const current = generation;
  const debug = [...consumers.values()].some(Boolean);
  if (!document.hidden) {
    try {
      const acquiredAt = performance.now();
      const snap = await getJson<TelemetrySnapshot>(debug ? '/api/telemetry?debug=1' : '/api/telemetry');
      if (current !== generation) return;
      if (consumers.size) state = { snap, failed: false, acquiredAt };
    } catch {
      if (current !== generation) return;
      if (consumers.size) state = { ...state, failed: true };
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

export function useTelemetry(enabled = true, debug = false) {
  const value = useSyncExternalStore(subscribe, getSnapshot);
  useEffect(() => {
    if (!enabled) return;
    const id = Symbol();
    consumers.set(id, debug);
    if (!running && timer === undefined) void poll();
    return () => {
      consumers.delete(id);
      if (!consumers.size) {
        // Abandon this acquisition: its eventual result must not publish or
        // change the running/timer state of a later consumer's loop.
        generation++;
        running = false;
        clearTimeout(timer);
        timer = undefined;
        state = { snap: null, failed: false, acquiredAt: 0 };
      }
    };
  }, [enabled, debug]);
  return value;
}
