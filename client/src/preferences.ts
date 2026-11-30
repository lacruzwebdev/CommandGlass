import type { PreferenceChange, PreferenceState } from '../../modules/preferences/index.ts';

/** Desktop failures remain failures: pending choices retry through the same transport. */
export async function updatePreferences(change: PreferenceChange): Promise<PreferenceState> {
  const bridge = window.commandglassApplication;
  const result = await bridge.updatePreferences(change);
  if (result.status !== 200) throw new Error('Preferences unavailable');
  return result.body as PreferenceState;
}
