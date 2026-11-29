import { LiveData, projectLiveState } from '../../../modules/live/index.ts';
import type { LiveTailer } from '../ingest/tailer.ts';
import type { WikiMissions } from '../game/wiki.ts';
import type { CommunityContracts } from '../game/starstrings.ts';
import { localizeEvent, type Store, type StoredEvent } from '../store/db.ts';
import { hostileNames } from '../store/contacts.ts';
import { getSetting } from '../store/economy.ts';
import { getLang, tx } from '../i18n.ts';
import { shardInfo } from '../parser/names.ts';
import { alertsFor } from '../alerts.ts';
import type { LiveState } from '../state/reducer.ts';

/** Data enrichment is supplied at the boundary; the module owns delivery and source lifetime. */
export function createLiveData({ tailer, wiki, community, store, gameDir }: {
  tailer: LiveTailer; wiki: WikiMissions; community: CommunityContracts; store: Store; gameDir: string;
}) {
  const channel = (gameDir.replace(/[\\/]+$/, '').split(/[\\/]/).pop() ?? 'LIVE').toUpperCase();
  return new LiveData({
    source: {
      state: () => tailer.state,
      status: () => tailer.status(),
      subscribe(events, session) {
        tailer.on('events', events);
        tailer.on('session', session);
        return () => { tailer.off('events', events); tailer.off('session', session); };
      },
    },
    project(state: LiveState | null) {
      return { state: projectLiveState(state, {
        shardLabel: id => shardInfo(id).label,
        wiki: (contract, title) => wiki.lookup(contract, title),
        community: (contract, title) => community.lookup(contract, title),
        reputationLabel: () => tx('reputación', 'reputation'),
      }), status: tailer.status(), channel };
    },
    localize: (event: StoredEvent) => localizeEvent(event),
    alerts: events => alertsFor(events, { hostiles: hostileNames(store) }),
    settings: () => ({ lang: getLang(), theme: getSetting<string>(store, 'theme') }),
    now: Date.now,
    heartbeat(callback) {
      const timer = setInterval(callback, 15_000);
      return () => clearInterval(timer);
    },
  });
}
