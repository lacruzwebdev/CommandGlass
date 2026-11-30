export type Language = 'en' | 'es';
export type ThemePreference = 'RSI' | 'Anvil' | 'Grey' | 'Drake' | 'Auto';
export interface PreferenceState { lang: Language; theme: ThemePreference | null }
export interface PreferenceChange { lang?: Language; theme?: ThemePreference }
export function validPreferenceChange(value: unknown): value is PreferenceChange {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const change = value as Record<string, unknown>;
  return Object.keys(change).length > 0
    && Object.keys(change).every(key => key === 'lang' || key === 'theme')
    && (change.lang === undefined || change.lang === 'en' || change.lang === 'es')
    && (change.theme === undefined || ['RSI', 'Anvil', 'Grey', 'Drake', 'Auto'].includes(change.theme as string));
}

/** Owns persisted choices; effective theme and navigation belong to each window. */
export class Preferences {
  private readonly storage: {
    read(): PreferenceState;
    write(change: PreferenceChange): void;
  };
  private readonly changed: (state: PreferenceState) => void;
  constructor(storage: Preferences['storage'], changed: (state: PreferenceState) => void) {
    this.storage = storage;
    this.changed = changed;
  }

  read(): PreferenceState { return this.storage.read(); }
  update(change: PreferenceChange): PreferenceState {
    if (!validPreferenceChange(change)) throw new Error('Invalid settings');
    this.storage.write(change);
    const state = this.read();
    this.changed(state);
    return state;
  }
}
