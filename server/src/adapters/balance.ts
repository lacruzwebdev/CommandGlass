import { GameBalance } from '../../../modules/balance/index.ts';
import type { GameTelemetry } from '../game/telemetry.ts';
import type { LiveTailer } from '../ingest/tailer.ts';
import type { Store } from '../store/db.ts';
import { observeBalance } from './balance/observe.ts';
import { sqliteBalance } from './balance/sqlite.ts';

export function createBalance(deps: {
  store: Store; now: () => number; gameDir: string; telemetry: GameTelemetry; tailer: LiveTailer;
}) {
  const balance = new GameBalance(sqliteBalance(deps.store), deps.now, deps.gameDir);
  const dispose = observeBalance(balance, deps.telemetry, deps.tailer);
  return { balance, dispose };
}
