import type { GameTelemetry } from '../game/telemetry.ts';

/** Reads renew the existing shared acquisition lease; neither windows nor instruments own a game connection. */
export function telemetryRead(source: Pick<GameTelemetry, 'touch' | 'snapshot' | 'debug'>, debug = false) {
  source.touch();
  return { ...source.snapshot(), ...(debug ? { debug: source.debug() } : {}) };
}
