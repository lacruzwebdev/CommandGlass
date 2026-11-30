import { Ships } from '../../../modules/ships/index.ts';
import type { WikiCatalog } from '../game/catalog.ts';
import type { Store } from '../store/db.ts';
import type { LiveTailer } from '../ingest/tailer.ts';
import { loadShips } from '../store/hangar.ts';
import { itemName } from '../parser/names.ts';
import { getLang } from '../i18n.ts';

export function createShips(store: Store, tailer: Pick<LiveTailer, 'state'>, catalog: WikiCatalog) {
  return new Ships({
    catalog, localItemName: itemName, language: getLang,
    history: {
      list: resolve => loadShips(store, resolve),
      states: () => [tailer.state, ...store.recentStates(30)].filter(s => s !== null),
    },
  });
}
