import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { reportClientError } from './clientLog.ts';
import type { GameEvent, Snapshot } from './types.ts';
import { acquireStream } from './stream.ts';

export interface Alert {
  id: string;
  ts: string;
  level: 'info' | 'warn' | 'danger' | 'good';
  kind: string;
  title: string;
  body: string | null;
  href: string | null;
}

interface Live {
  snapshot: Snapshot | null;
  /** Eventos recibidos en directo desde que se abrió la app (más reciente primero). */
  liveEvents: GameEvent[];
  /** Alertas recibidas en directo (más reciente primero). */
  alerts: Alert[];
  connected: boolean;
  generation: number;
}

const LiveContext = createContext<Live>({ snapshot: null, liveEvents: [], alerts: [], connected: false, generation: 0 });

export function LiveProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [liveEvents, setLiveEvents] = useState<GameEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [alerts, setAlerts] = useState<Alert[]>([]);

  useEffect(() => {
    const { stream: es, release, replay } = acquireStream();
    let lost: ReturnType<typeof setTimeout> | undefined;
    const onOpen = () => {
      if (lost !== undefined) setGeneration(value => value + 1);
      setConnected(true);
      clearTimeout(lost);
      lost = undefined;
    };
    const onError = () => {
      setConnected(false);
      // A recovered worker may use another game context/database. Event IDs are local to it.
      setLiveEvents([]);
      setAlerts([]);
      // El navegador reintenta solo; si en 15 s no ha vuelto, queda constancia en el PC (una vez por página).
      lost ??= setTimeout(() => {
        if (es.readyState !== 1) reportClientError('Conexión en directo perdida más de 15 s');
      }, 15_000);
    };
    const onState = (e: Event) => setSnapshot(JSON.parse((e as MessageEvent).data));
    const onStatus = (e: Event) => {
      const status = JSON.parse((e as MessageEvent).data);
      setSnapshot((s) => (s ? { ...s, status } : s));
    };
    const onEvents = (e: Event) => {
      const incoming = (JSON.parse((e as MessageEvent).data) as GameEvent[]).reverse();
      setLiveEvents((prev) => mergeEvents(incoming, prev).slice(0, 300));
    };
    const onAlerts = (e: Event) => {
      const incoming = (JSON.parse((e as MessageEvent).data) as Alert[]).reverse();
      setAlerts((prev) => {
        const seen = new Set<string>();
        return [...incoming, ...prev].filter(alert => seen.has(alert.id) ? false : (seen.add(alert.id), true));
      });
    };
    const listeners = { open: onOpen, error: onError, state: onState, status: onStatus, events: onEvents, alerts: onAlerts };
    for (const [event, listener] of Object.entries(listeners)) es.addEventListener(event, listener);
    replay('state', onState);
    replay('status', onStatus);
    if (es.readyState === 1) onOpen();
    return () => {
      clearTimeout(lost);
      for (const [event, listener] of Object.entries(listeners)) es.removeEventListener(event, listener);
      release();
    };
  }, []);

  return <LiveContext.Provider value={{ snapshot, liveEvents, alerts, connected, generation }}>{children}</LiveContext.Provider>;
}

export const useLive = () => useContext(LiveContext);

/** Une eventos sin duplicados, del más reciente al más antiguo. */
export function mergeEvents(a: GameEvent[], b: GameEvent[]): GameEvent[] {
  const seen = new Set<number>();
  return [...a, ...b]
    .filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)))
    .sort((x, y) => y.id - x.id);
}
