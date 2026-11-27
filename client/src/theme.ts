import rsiLogo from './assets/rsi-logo.svg';
import anvilLogo from './assets/anvil-logo.svg';
import greyLogo from './assets/grey-logo.svg';
import drakeLogo from './assets/drake-logo.svg';

export const THEMES = {
  RSI: { label: 'RSI', logo: rsiLogo },
  Anvil: { label: 'Anvil', logo: anvilLogo },
  Grey: { label: 'Grey', logo: greyLogo },
  Drake: { label: 'Drake', logo: drakeLogo },
} as const;
export type ManufacturerTheme = keyof typeof THEMES;
export function normalizeTheme(value: string | null): ManufacturerTheme {
  return value === 'Anvil' || value === 'Grey' || value === 'Drake' ? value : 'RSI';
}
export function readTheme(): ManufacturerTheme {
  try { return normalizeTheme(window.localStorage.getItem('cg-theme')); }
  catch { return 'RSI'; }
}
export function persistTheme(value: string): ManufacturerTheme {
  const next = normalizeTheme(value);
  try { window.localStorage.setItem('cg-theme', next); } catch { /* session preference still applies */ }
  return next;
}
