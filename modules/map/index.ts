import { jumpVisits, placeInfo, placeLocator, type Place, type RouteStop } from './places.ts';
import type { MapSource } from './types.ts';
export type { MapSource, MapData, MapBody } from './types.ts';
export { foldPlaces, historyPlaces, jumpVisits, placeInfo, placeLocator, MOON_OF } from './places.ts';
export type { Place, RouteStop, PlaceAt, PlaceRow } from './places.ts';
export { jumpGate, normName } from './names.ts';

export interface MapDependencies {
  source: MapSource;
  history(): { places: Place[]; route: RouteStop[]; routeSessionId: number | null; gameBuild: string | null };
  location(): { code: string; name: string; system: string | null; body: string | null; since: string } | null;
}

/** A complete map reading: discovery, history, current location and source status. */
export class MapApplication {
  private readonly deps: MapDependencies;
  constructor(deps: MapDependencies) { this.deps = deps; }

  read() {
    const { places, route, routeSessionId, gameBuild } = this.deps.history();
    const cur = this.deps.location();
    const map = this.deps.source.get();
    const locate = placeLocator(map);
    const located = places.map(p => ({ ...p, ...locate(p) }));
    const current = cur ? { code: cur.code, name: cur.name, ...placeInfo(cur.code, cur.system, cur.body), since: cur.since } : null;
    const visitedIds = new Set(located.map(p => p.at).filter(Boolean));
    const systems = (map?.systems ?? []).map(s => ({ ...s, bodies: s.bodies.filter(b => !b.hidden || visitedIds.has(b.id)) }));
    for (const p of places) if (p.system && !systems.some(s => s.name === p.system)) systems.push({ name: p.system, bodies: [], belts: [] });
    const used = jumpVisits(places);
    const pairs = new Map((map?.jumps ?? []).map(j => [[...j].sort().join('|'), j]));
    for (const k of used.keys()) if (!pairs.has(k)) pairs.set(k, k.split('|') as [string, string]);
    return {
      starmap: { ...this.deps.source.info }, gameBuild, systems,
      jumps: [...pairs.entries()].map(([k, [a, b]]) => ({ a, b, visits: used.get(k) ?? 0 })),
      places: located, route: route.map(r => ({ ...r, ...locate(r) })), routeSessionId,
      current: current ? { ...current, ...locate(current) } : null,
    };
  }
}
export type MapReading = ReturnType<MapApplication['read']>;
