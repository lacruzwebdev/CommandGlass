import type { ApplicationBridge } from '../../shared/application-ipc.ts';
import type { TelemetrySnapshot } from './telemetry-types.ts';

/** Desktop never falls back to HTTP after IPC loss. Cancellation discards late readings. */
export async function readTelemetry(debug: boolean, signal: AbortSignal): Promise<TelemetrySnapshot> {
  signal.throwIfAborted();
  const bridge: ApplicationBridge | undefined = window.commandglassApplication;
  if (!bridge) {
    const response = await fetch(debug ? '/api/telemetry?debug=1' : '/api/telemetry', { credentials: 'same-origin', signal });
    if (!response.ok) throw new Error('Telemetry unavailable');
    return response.json();
  }
  const result = await new Promise<Awaited<ReturnType<ApplicationBridge['telemetry']>>>((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    (debug ? bridge.telemetryDebug() : bridge.telemetry()).then(resolve, reject)
      .finally(() => signal.removeEventListener('abort', abort));
  });
  signal.throwIfAborted();
  if (result.status !== 200) throw new Error('Telemetry unavailable');
  return result.body as TelemetrySnapshot;
}
