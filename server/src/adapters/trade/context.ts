import type { TradeContext, TradeState } from '../../../../modules/trade/index.ts';
import type { LiveTailer } from '../../ingest/tailer.ts';
import type { LiveState } from '../../state/reducer.ts';
import type { Store } from '../../store/db.ts';
import { placeInfo } from '../../store/places.ts';

/** Adapt log observations without substituting the active telemetry vehicle. */
export function tradeContext(tailer: LiveTailer, store: Store): TradeContext {
  const state = (value: LiveState): TradeState => ({
    location: value.location ? {
      name: value.location.name,
      system: placeInfo(value.location.code, value.location.system, value.location.body).system,
      since: value.location.since,
    } : null,
    ship: value.ship,
  });
  return {
    current: tailer.state ? state(tailer.state) : null,
    recent: store.recentStates(30).map(state),
  };
}
