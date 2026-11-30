import type { GameBalance } from '../../../../modules/balance/index.ts';
import type { GameTelemetry, TelemetryFrame } from '../../game/telemetry.ts';
import type { LiveTailer } from '../../ingest/tailer.ts';
import type { StoredEvent } from '../../store/db.ts';
import type { LiveState } from '../../state/reducer.ts';

export function observeBalance(balance: GameBalance, telemetry: GameTelemetry, tailer: LiveTailer) {
  balance.session(tailer.status().sessionId, tailer.state?.build ?? null);
  const onFrame = (frame: TelemetryFrame) => balance.receive(frame.actor?.uecBalance ?? null);
  const onDisconnect = () => balance.disconnect();
  telemetry.on('frame', onFrame);
  telemetry.on('disconnected', onDisconnect);
  const onEvents = (raw: StoredEvent[], state: LiveState) => {
    balance.observe({ build: state.build ?? undefined });
    for (const event of raw) {
      if (event.type === 'session.login') balance.login(event.data);
      if (event.type === 'session.quit') balance.disconnect();
    }
  };
  const onSession = (state: LiveState) => {
    balance.session(tailer.status().sessionId, state.build);
    balance.disconnect();
  };
  tailer.on('events', onEvents);
  tailer.on('session', onSession);

  return () => {
    tailer.off('events', onEvents);
    tailer.off('session', onSession);
    telemetry.off('frame', onFrame);
    telemetry.off('disconnected', onDisconnect);
  };
}
