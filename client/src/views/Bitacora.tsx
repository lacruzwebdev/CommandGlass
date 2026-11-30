import { applicationBody } from '../application.ts';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORY, EventRow } from '../components/EventRow.tsx';
import { day, duration, sameDay } from '../format.ts';
import { useLang } from '../lang.tsx';
import { mergeEvents, useLive } from '../live.tsx';
import type { Category, GameEvent, SessionSummary } from '../types.ts';
import './bitacora-edge.css';

const PAGE = 120;

export function Bitacora() {
  const { snapshot, liveEvents, connected } = useLive();
  const currentSession = snapshot?.status.sessionId ?? null;
  const [session, setSession] = useState<string>('current');
  const [cats, setCats] = useState<Category[]>([]);
  const [details, setDetails] = useState(false);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [events, setEvents] = useState<GameEvent[]>([]);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<'initial' | 'more' | null>(null);
  const [retry, setRetry] = useState(0);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const baseline = useRef(0);
  const generation = useRef(0);
  const listRef = useRef<HTMLDivElement>(null);
  const { t } = useLang();

  useEffect(() => {
    let cancelled = false;
    applicationBody<SessionSummary[]>(window.commandglassApplication.historySessions(200)).then(value => {
      if (!cancelled) setSessions(value);
    }).catch(() => { /* The event query exposes the retry state. Reconnect also retries sessions. */ });
    return () => { cancelled = true; };
  }, [connected, currentSession, retry]);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const params = useMemo(() => ({
    session: session === 'all' ? undefined : session === 'current' ? 'current' as const : Number(session),
    minImportance: details ? undefined : 1, categories: cats.length ? cats : undefined,
    search: debounced || undefined, limit: PAGE,
  }), [session, details, cats, debounced]);

  useEffect(() => {
    let cancelled = false;
    ++generation.current;
    setLoading(true);
    setError(null);
    applicationBody<GameEvent[]>(window.commandglassApplication.historyEvents(params)).then((evs) => {
      if (cancelled) return;
      setEvents(evs);
      listRef.current?.scrollTo({ top: 0 });
      setDone(evs.length < PAGE);
      baseline.current = evs[0]?.id ?? 0;
      setLoading(false);
    }).catch(() => {
      if (cancelled) return;
      setError('initial');
      setLoading(false);
    });
    return () => {
      cancelled = true;
      ++generation.current;
    };
  }, [params, retry, connected, currentSession]);

  const loadMore = () => {
    const requestGeneration = generation.current;
    const last = events[events.length - 1];
    if (!last) return;
    setLoading(true);
    setError(null);
    applicationBody<GameEvent[]>(window.commandglassApplication.historyEvents({...params, beforeId: last.id})).then((evs) => {
      if (requestGeneration !== generation.current) return;
      setEvents((prev) => mergeEvents(prev, evs));
      setDone(evs.length < PAGE);
      setLoading(false);
    }).catch(() => {
      if (requestGeneration !== generation.current) return;
      setError('more');
      setLoading(false);
    });
  };

  // Eventos en directo que encajan con los filtros actuales.
  const shown = useMemo(() => {
    const target = session === 'current' ? currentSession : Number(session);
    const live = liveEvents.filter(
      (e) =>
        (session === 'all' || e.sessionId === target) &&
        (details || e.importance >= 1) &&
        (!cats.length || cats.includes(e.category)) &&
        (!debounced || e.summary.toLowerCase().includes(debounced.toLowerCase())),
    );
    return mergeEvents(live, events);
  }, [liveEvents, events, session, currentSession, details, cats, debounced]);

  const toggleCat = (c: Category) => setCats((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));

  return (
    <div className="bitacora">
      <div className="toolbar">
        <select className="select" value={session} onChange={(e) => setSession(e.target.value)} aria-label={t('Sesión', 'Session')}>
          <option value="current">{t('Esta sesión', 'This session')}</option>
          <option value="all">{t('Todo el historial', 'Full history')}</option>
          {sessions.map((s) => (
            <option key={s.id} value={String(s.id)}>
              {s.started_at ? `${day(s.started_at)} · ${duration(s.started_at, s.ended_at)}` : s.key}
            </option>
          ))}
        </select>
        <input
          className="search"
          type="search"
          placeholder={t('Buscar: Levski, Constellation, nombre de jugador…', 'Search: Levski, Constellation, player name…')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={t('Buscar en la bitácora', 'Search the logbook')}
        />
      </div>
      <div className="toolbar">
        {(Object.keys(CATEGORY) as Category[]).map((c) => {
          const Icon = CATEGORY[c].icon;
          return (
            <button key={c} className={`chip ${cats.includes(c) ? 'on' : ''}`} aria-pressed={cats.includes(c)} onClick={() => toggleCat(c)}>
              <Icon size={15} className={`c-${c}`} aria-hidden /> {t(CATEGORY[c].label)}
            </button>
          );
        })}
        <button className={`chip ${details ? 'on' : ''}`} aria-pressed={details} onClick={() => setDetails((d) => !d)}>
          {details ? t('Ocultar detalles', 'Hide details') : t('Ver detalles', 'Show details')}
        </button>
      </div>

      <div className="panel bitacora-events" ref={listRef} role="region" aria-label={t('Eventos de bitácora', 'Logbook events')} tabIndex={0}>
        {loading && <div className="bitacora-message" role="status">{t('Cargando eventos…', 'Loading events…')}</div>}
        {shown.length === 0 && !loading && !error && (
          <div className="empty">
            {t(
              'No hay eventos con estos filtros. Prueba a quitar alguno o a buscar en todo el historial.',
              'No events match these filters. Try removing some or searching the full history.',
            )}
          </div>
        )}
        {shown.map((e, i) => {
          const prev = shown[i - 1];
          const newDay = !prev || !sameDay(prev.ts, e.ts);
          return (
            <div key={e.id}>
              {newDay && <div className="day-head">{day(e.ts)}</div>}
              <EventRow e={e} fresh={e.id > baseline.current && baseline.current > 0} />
            </div>
          );
        })}
      </div>

      {error && (
        <div className="bitacora-message" role="alert">
          {t('No se pudieron cargar los eventos.', 'Could not load events.')}
          {' '}
          <button className="chip" onClick={() => error === 'more' ? loadMore() : setRetry((n) => n + 1)}>
            {t('Reintentar', 'Retry')}
          </button>
        </div>
      )}
      {!done && shown.length > 0 && !error && (
        <button className="more" onClick={loadMore} disabled={loading}>
          {loading ? t('Cargando…', 'Loading…') : t('Cargar más', 'Load more')}
        </button>
      )}
    </div>
  );
}
