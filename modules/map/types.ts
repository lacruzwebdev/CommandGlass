export interface MapBody {
  id: string;
  name: string;
  kind: 'star' | 'planet' | 'moon' | 'city' | 'station' | 'gateway' | 'outpost' | 'asteroid' | 'poi';
  parent: string | null;
  x: number;
  y: number;
  radius?: number;
  hidden?: boolean;
}
export interface MapData {
  systems: { name: string; bodies: MapBody[]; belts: { name: string | null; inner: number; outer: number }[] }[];
  jumps: [string, string][];
}
export interface MapSource {
  get(): MapData | null;
  info: { source: string; build: string | null; fetchedAt: string | null; error: string | null };
}
