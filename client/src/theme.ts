import rsiLogo from './assets/rsi-logo.svg';
import anvilLogo from './assets/anvil-logo.svg';

export const THEMES = {
  RSI: { label: 'RSI', logo: rsiLogo },
  Anvil: { label: 'Anvil', logo: anvilLogo },
} as const;
export type ManufacturerTheme = keyof typeof THEMES;
export function readTheme(): ManufacturerTheme {
  try { return window.localStorage.getItem('cg-theme') === 'Anvil' ? 'Anvil' : 'RSI'; }
  catch { return 'RSI'; }
}
