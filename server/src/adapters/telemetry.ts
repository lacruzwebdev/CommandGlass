import type { GameTelemetry } from '../game/telemetry.ts';
import type { GameBalance } from '../../../modules/balance/index.ts';

/** Reads renew the existing shared acquisition lease; neither windows nor instruments own a game connection. */
export function telemetryRead(source: Pick<GameTelemetry, 'touch' | 'snapshot' | 'debug'>, debug = false) {
  source.touch();
  return { ...source.snapshot(), ...(debug ? { debug: source.debug() } : {}) };
}

/** The panel receives the same authoritative Balance as Trade. */
export function telemetryWithBalance(source: Parameters<typeof telemetryRead>[0], balance: Pick<GameBalance, 'snapshot'>, debug = false) {
  return { ...telemetryRead(source, debug), balance: balance.snapshot() };
}
