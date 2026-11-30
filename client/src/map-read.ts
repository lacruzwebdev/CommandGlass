import type { MapReading } from '../../modules/map/index.ts';
import { getJson } from './live.tsx';

/** A failed desktop read never silently changes transport. */
export async function readMap(): Promise<MapReading> {
  const bridge = window.commandglassApplication;
  if (!bridge) return getJson<MapReading>('/api/map');
  const result = await bridge.map();
  if (result.status !== 200) throw new Error('Map unavailable');
  return result.body as MapReading;
}
