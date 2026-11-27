import rsiLogo from './assets/rsi-logo.svg';
import anvilLogo from './assets/anvil-logo.svg';
import greyLogo from './assets/grey-logo.svg';
import drakeLogo from './assets/drake-logo.svg';
import { useEffect, useState } from 'react';
import { useTelemetry } from './telemetry.ts';

export const THEMES = {
  RSI: { label: 'RSI', logo: rsiLogo },
  Anvil: { label: 'Anvil', logo: anvilLogo },
  Grey: { label: 'Grey', logo: greyLogo },
  Drake: { label: 'Drake', logo: drakeLogo },
} as const;
export type ManufacturerTheme = keyof typeof THEMES;
export type ThemePreference = ManufacturerTheme | 'Auto';
export function normalizeTheme(value: string | null): ThemePreference {
  return value === 'Auto' || value === 'Anvil' || value === 'Grey' || value === 'Drake' ? value : 'RSI';
}
export function readTheme(): ThemePreference {
  try { return normalizeTheme(window.localStorage.getItem('cg-theme')); }
  catch { return 'RSI'; }
}
export function persistTheme(value: string): ThemePreference {
  const next = normalizeTheme(value);
  try { window.localStorage.setItem('cg-theme', next); } catch { /* session preference still applies */ }
  return next;
}

export function useManufacturerTheme() {
  const [preference, setPreference] = useState(readTheme);
  const [automatic, setAutomatic] = useState<ManufacturerTheme>('RSI');
  const { snap, failed, acquiredAt } = useTelemetry(preference === 'Auto');
  useEffect(() => {
    if (preference !== 'Auto' || failed || snap?.link !== 'live' || !snap.vehicle) return;
    // Conservatively include transport and cache time in the vehicle-block expiry.
    if ((snap.blocks.vehicle ?? Infinity) + performance.now() - acquiredAt > 1500) return;
    const prefix = snap.vehicle.className?.split('_')[0];
    setAutomatic(prefix === 'ANVL' ? 'Anvil' : prefix === 'DRAK' ? 'Drake' : prefix === 'GRIN' ? 'Grey' : 'RSI');
  }, [preference, snap, failed, acquiredAt]);
  return {
    preference,
    theme: preference === 'Auto' ? automatic : preference,
    chooseTheme: (value: string) => setPreference(persistTheme(value)),
  };
}
