import type { PreferenceChange, PreferenceState } from '../../modules/preferences/index.ts';

/** Desktop failures remain failures: pending choices retry through the same transport. */
export async function updatePreferences(change: PreferenceChange): Promise<PreferenceState> {
  const bridge = window.commandglassApplication;
  if (bridge) {
    const result = await bridge.updatePreferences(change);
    if (result.status !== 200) throw new Error('Preferences unavailable');
    return result.body as PreferenceState;
  }
  const response = await fetch('/api/settings', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(change),
  });
  if (!response.ok) throw new Error('Preferences unavailable');
  return response.json();
}
