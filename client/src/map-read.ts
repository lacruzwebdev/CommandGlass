import type { MapReading } from '../../modules/map/index.ts';

/** A failed desktop read never silently changes transport. */
export async function readMap(): Promise<MapReading> {
  const bridge = window.commandglassApplication;
  const result = await bridge.map();
  if (result.status !== 200) throw new Error('Map unavailable');
  return result.body as MapReading;
}
