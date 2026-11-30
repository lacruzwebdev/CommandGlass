import { Preferences } from '../../../modules/preferences/index.ts';
import type { PreferenceState } from '../../../modules/preferences/index.ts';
import type { Store } from '../store/db.ts';
import { getSetting, setSetting } from '../store/economy.ts';
import { defaultLang, setLang } from '../i18n.ts';

export function createPreferences(store: Store, refresh: () => void) {
  const read = (): PreferenceState => {
    const lang = getSetting<string>(store, 'lang');
    return {
      lang: lang === 'en' || lang === 'es' ? lang : defaultLang(),
      theme: getSetting<PreferenceState['theme']>(store, 'theme'),
    };
  };
  setLang(read().lang);
  return new Preferences({
    read,
    write(change) {
      if (change.lang !== undefined) setSetting(store, 'lang', change.lang);
      if (change.theme !== undefined) setSetting(store, 'theme', change.theme);
    },
  }, state => { setLang(state.lang); refresh(); });
}
