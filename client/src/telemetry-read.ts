import { applicationBody, untilAborted } from './application.ts';
import type { TelemetrySnapshot } from './telemetry-types.ts';

/** Desktop never falls back to HTTP after IPC loss. Cancellation discards late readings. */
export async function readTelemetry(debug: boolean, signal: AbortSignal): Promise<TelemetrySnapshot> {
  signal.throwIfAborted();
  const bridge = window.commandglassApplication;
  return untilAborted(applicationBody<TelemetrySnapshot>(debug ? bridge.telemetryDebug() : bridge.telemetry()), signal);
}
