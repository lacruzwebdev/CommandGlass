import { createContext, Fragment, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { postJson } from './live.tsx';
import { normalizeTheme, persistTheme, readTheme, useManufacturerTheme, type ManufacturerTheme, type ThemePreference } from './theme.ts';
import { acquireStream } from './stream.ts';

/**
 * Idioma de CommandGlass: en inglés, todo en inglés; en español, todo en español salvo los nombres propios
 * (sitios, naves, objetos, facciones, acciones del juego…), que nunca se traducen.
 * Se guarda en el servidor local, así que es el mismo en todas las ventanas.
 *
 * En los componentes: const { t } = useLang(); t('Ubicación', 'Location').
 * Fuera de React (format.ts y utilidades): tr('Ubicación', 'Location').
 */

export type Lang = 'en' | 'es';
/** Nombre antiguo: el idioma ya no es solo el de los términos del juego, es el de toda la interfaz. */
export type GameLang = Lang;

const STORE_KEY = 'cg-lang';

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORE_KEY);
    if (saved === 'en' || saved === 'es') return saved;
  } catch {
    /* sin almacenamiento */
  }
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en';
}

let current: Lang = initialLang();

/** Idioma actual, para código fuera de React. */
export const getLang = (): Lang => current;
/** Locale para fechas y números. */
export const locale = (): string => (current === 'es' ? 'es-ES' : 'en-US');
/** Texto en el idioma actual, para código fuera de React. */
export const tr = (es: string, en: string): string => (current === 'es' ? es : en);

export interface Translate {
  (es: string, en: string): string;
  (s: { en: string; es: string }): string;
}

interface LangCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** t('Tren de aterrizaje', 'Landing gear') o t({ en, es }) para los términos de terms.ts. */
  t: Translate;
}

const makeT = (lang: Lang): Translate =>
  ((a: string | { en: string; es: string }, b?: string) => (typeof a === 'string' ? (lang === 'es' ? a : (b ?? a)) : a[lang])) as Translate;

const Ctx = createContext<LangCtx>({ lang: current, setLang: () => {}, t: makeT(current) });
const ThemeCtx = createContext<{ theme: ManufacturerTheme; preference: ThemePreference; setTheme: (value: string) => void }>({
  theme: 'RSI', preference: 'RSI', setTheme: () => {},
});
export const useTheme = () => useContext(ThemeCtx);
interface Preferences { lang: Lang; theme: ThemePreference | null }
type PreferenceChange = { lang?: Lang; theme?: ThemePreference };
const PENDING_KEY = 'cg-pending-preferences';
function readPending(): PreferenceChange {
  try {
    const value = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '{}') as PreferenceChange;
    return {
      ...(value.lang === 'en' || value.lang === 'es' ? { lang: value.lang } : {}),
      ...(typeof value.theme === 'string' ? { theme: normalizeTheme(value.theme) } : {}),
    };
  } catch { return {}; }
}
function savePending(value: PreferenceChange) {
  try {
    if (Object.keys(value).length) localStorage.setItem(PENDING_KEY, JSON.stringify(value));
    else localStorage.removeItem(PENDING_KEY);
  } catch { /* La elección sigue disponible durante esta sesión. */ }
}

function apply(l: Lang) {
  current = l;
  document.documentElement.lang = l;
  try {
    localStorage.setItem(STORE_KEY, l);
  } catch {
    /* sin almacenamiento */
  }
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [initialPending] = useState(readPending);
  const [lang, setLangState] = useState<Lang>(initialPending.lang ?? current);
  const [preference, setThemeState] = useState<ThemePreference>(() => initialPending.theme ?? readTheme());
  const { theme } = useManufacturerTheme(preference);
  const serverLang = useRef<Lang | null>(null);
  const pending = useRef<PreferenceChange>(initialPending);
  const sending = useRef<PreferenceChange | null>(null);
  const observed = useRef<Preferences | null>(null);
  const retry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = useRef(false);
  // Sube cuando el servidor ya ha cambiado de idioma: las vistas se vuelven a montar y piden sus datos otra vez,
  // porque algunos textos (bitácora, avisos, consejos de contratos) los escribe el servidor.
  const [epoch, setEpoch] = useState(0);

  useEffect(() => {
    apply(lang);
  }, [lang]);

  function receive(settings: Preferences) {
    if (pending.current.lang === undefined && sending.current?.lang === undefined && (settings.lang === 'en' || settings.lang === 'es')) {
      const changed = (serverLang.current ?? current) !== settings.lang;
      serverLang.current = settings.lang;
      apply(settings.lang);
      setLangState(settings.lang);
      if (changed) setEpoch((n) => n + 1);
    }
    // Conserva el tema local de instalaciones anteriores hasta la primera elección.
    if (pending.current.theme === undefined && sending.current?.theme === undefined && settings.theme != null) setThemeState(persistTheme(settings.theme));
  }

  // Serializa las escrituras y conserva la última elección mientras no haya conexión.
  async function flush() {
    if (!mounted.current || sending.current || !Object.keys(pending.current).length) return;
    clearTimeout(retry.current);
    const change = pending.current;
    const observedBefore = observed.current;
    pending.current = {};
    sending.current = change;
    try {
      const settings = await postJson<Preferences>('/api/settings', change);
      sending.current = null;
      savePending(pending.current);
      if (!mounted.current) return;
      // Un SSE posterior puede incluir una elección de otra ventana más reciente que el POST.
      receive(observed.current && observed.current !== observedBefore ? observed.current : settings);
      void flush();
    } catch {
      sending.current = null;
      pending.current = { ...change, ...pending.current };
      savePending(pending.current);
      if (mounted.current) retry.current = setTimeout(() => void flush(), 3000);
    }
  }

  useEffect(() => {
    mounted.current = true;
    // Comparte la conexión con los datos del juego; también funciona fuera de Electron.
    const { stream, release, replay } = acquireStream();
    const onSettings = (event: Event) => {
      observed.current = JSON.parse((event as MessageEvent).data) as Preferences;
      receive(observed.current);
    };
    const onOpen = () => void flush();
    stream.addEventListener('settings', onSettings);
    stream.addEventListener('open', onOpen);
    replay('settings', onSettings);
    if (stream.readyState === EventSource.OPEN) onOpen();
    return () => {
      mounted.current = false;
      clearTimeout(retry.current);
      stream.removeEventListener('settings', onSettings);
      stream.removeEventListener('open', onOpen);
      release();
    };
  }, []);

  const setLang = (l: Lang) => {
    apply(l);
    setLangState(l);
    pending.current.lang = l;
    savePending({ ...sending.current, ...pending.current });
    void flush();
  };

  const setTheme = (value: string) => {
    const next = normalizeTheme(value);
    setThemeState(persistTheme(next));
    pending.current.theme = next;
    savePending({ ...sending.current, ...pending.current });
    void flush();
  };

  return (
    <Ctx.Provider value={{ lang, setLang, t: makeT(lang) }}>
      <ThemeCtx.Provider value={{ theme, preference, setTheme }}>
        <Fragment key={epoch}>{children}</Fragment>
      </ThemeCtx.Provider>
    </Ctx.Provider>
  );
}

export const useLang = () => useContext(Ctx);

export function LangSwitch() {
  const { lang, setLang, t } = useLang();
  const label = t('Idioma', 'Language');
  return (
    <div className="lang-switch" role="group" aria-label={label} title={label}>
      {(['en', 'es'] as const).map((l) => (
        <button key={l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)} aria-pressed={lang === l} lang={l}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
