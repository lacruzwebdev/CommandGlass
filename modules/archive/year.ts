import type { ArchiveSession, ArchiveMission } from './types.ts';

export interface ArchiveYearData {
  years: number[];
  sessions: ArchiveSession[];
  missions: ArchiveMission[];
  kindLabel(kind: string): string;
  ships: { name: string; own: boolean; boarded: number; qtJumps: number }[];
  places: { name: string; visits: number }[];
  companions: { name: string; sessions: number }[];
  nemeses: { name: string; times: number }[];
  purchases: { ts: string; price: number }[];
  rewards: { ts: string; amount: number }[];
}

/** Resumen de un año de juego ("tu año en Star Citizen"). */

export interface Wrapped {
  year: number;
  years: number[];
  hours: number;
  sessions: number;
  longest: { startedAt: string; minutes: number } | null;
  busiestDay: { day: string; minutes: number } | null;
  missions: { completed: number; accepted: number; topKinds: { label: string; completed: number }[] };
  ships: { name: string; uses: number }[];
  places: { name: string; visits: number }[];
  companions: { name: string; sessions: number }[];
  nemeses: { name: string; times: number }[];
  deaths: number;
  shipsLost: number;
  vehiclesDestroyed: number;
  qtJumps: number;
  spent: number;
  rewards: number;
}

export function buildWrapped(data: ArchiveYearData, year: number): Wrapped {
  const inYear = (ts: string | null | undefined) => !!ts && ts.startsWith(String(year));
  const { years } = data;
  const sessions = data.sessions.filter(s => inYear(s.started_at) && s.ended_at !== null);
  let totalMin = 0;
  let longest: Wrapped['longest'] = null;
  const byDay = new Map<string, number>();
  let deaths = 0, shipsLost = 0, vehiclesDestroyed = 0, qtJumps = 0;
  for (const s of sessions) {
    const min = Math.max(0, (Date.parse(s.ended_at!) - Date.parse(s.started_at!)) / 60_000);
    totalMin += min;
    if (!longest || min > longest.minutes) longest = { startedAt: s.started_at!, minutes: Math.round(min) };
    const d = s.started_at!.slice(0, 10);
    byDay.set(d, (byDay.get(d) ?? 0) + min);
    if (s.state) {
      const st = JSON.parse(s.state).stats;
      deaths += st?.deaths ?? 0;
      shipsLost += st?.shipsLost ?? 0;
      vehiclesDestroyed += st?.vehiclesDestroyed ?? 0;
      qtJumps += st?.qtJumps ?? 0;
    }
  }
  const busiest = [...byDay.entries()].sort((a, b) => b[1] - a[1])[0];

  const missions = data.missions.filter((m) => inYear(m.acceptedAt));
  const kinds = new Map<string, number>();
  for (const m of missions) if (m.outcome === 'completed') kinds.set(data.kindLabel(m.kind), (kinds.get(data.kindLabel(m.kind)) ?? 0) + 1);

  const ships = data.ships
    .filter((s) => s.own)
    .map((s) => ({ name: s.name, uses: s.boarded + s.qtJumps }))
    .sort((a, b) => b.uses - a.uses)
    .slice(0, 5);

  const places = data.places.slice(0, 5).map((p) => ({ name: p.name, visits: p.visits }));
  const { companions, nemeses, purchases, rewards } = data;

  return {
    year,
    years,
    hours: Math.round(totalMin / 60),
    sessions: sessions.length,
    longest,
    busiestDay: busiest ? { day: busiest[0], minutes: Math.round(busiest[1]) } : null,
    missions: {
      accepted: missions.length,
      completed: missions.filter((m) => m.outcome === 'completed').length,
      topKinds: [...kinds.entries()].map(([label, completed]) => ({ label, completed })).sort((a, b) => b.completed - a.completed).slice(0, 4),
    },
    ships,
    places,
    companions,
    nemeses,
    deaths,
    shipsLost,
    vehiclesDestroyed,
    qtJumps,
    spent: purchases.filter((p) => inYear(p.ts)).reduce((a, p) => a + p.price, 0),
    rewards: rewards.filter((r) => inYear(r.ts)).reduce((a, r) => a + r.amount, 0),
  };
}
