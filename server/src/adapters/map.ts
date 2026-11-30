import { MapApplication, type MapSource } from '../../../modules/map/index.ts';
import { loadPlaces } from '../store/places.ts';
import type { Store } from '../store/db.ts';
import type { LiveTailer } from '../ingest/tailer.ts';

export function createMap(store: Store, tailer: LiveTailer, source: MapSource) {
  return new MapApplication({
    source,
    location: () => tailer.state?.location ?? null,
    history: () => {
      const lastBuild = store.db.prepare(`SELECT build FROM sessions WHERE build IS NOT NULL ORDER BY id DESC LIMIT 1`).get() as { build: string } | undefined;
      return { ...loadPlaces(store), gameBuild: lastBuild?.build ?? null };
    },
  });
}
