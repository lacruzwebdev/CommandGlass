import { applicationBody } from '../application.ts';
import { Activity, Crosshair, FileText, MapPin, Rocket, ShieldAlert, ShieldCheck, Target } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ContractGains } from '../components/ContractGains.tsx';
import { EventRow } from '../components/EventRow.tsx';
import { useLang } from '../lang.tsx';
import { duration, hhmm, n } from '../format.ts';
import { mergeEvents, useLive } from '../live.tsx';
import type { GameEvent, LiveState } from '../types.ts';

export function Ahora() {
  const { snapshot, liveEvents } = useLive();
  const state = snapshot?.state ?? null;
  const sessionId = snapshot?.status.sessionId ?? null;
  const [recent, setRecent] = useState<GameEvent[]>([]);
  const [baseline, setBaseline] = useState(0);
  const [feedStatus, setFeedStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const { t } = useLang();
  useTick(30_000);

  useEffect(() => {
    let current = true;
    setRecent([]);
    setBaseline(0);
    if (sessionId === null) {
      setFeedStatus('ready');
      return;
    }
    setFeedStatus('loading');
    applicationBody<GameEvent[]>(window.commandglassApplication.historyEvents({ session: 'current', minImportance: 1, limit: 14 })).then((evs) => {
      if (!current) return;
      setRecent(evs);
      setBaseline(evs[0]?.id ?? 0);
      setFeedStatus('ready');
    }).catch(() => {
      if (current) setFeedStatus('error');
    });
    return () => { current = false; };
  }, [sessionId, attempt]);

  const feed = useMemo(
    () => mergeEvents(liveEvents.filter((e) => e.importance >= 1 && e.sessionId === sessionId), recent).slice(0, 14),
    [liveEvents, recent, sessionId],
  );

  if (!state) {
    return (
      <div className="soon-view">
        <div>
          <h2>{t('Esperando al juego', 'Waiting for the game')}</h2>
          <p>
            {t(
              'Cuando arranques Star Citizen, aquí verás dónde estás, en qué nave y qué contratos llevas.',
              "Once you launch Star Citizen, you'll see here where you are, which ship you're in and which contracts you have.",
            )}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="stack now-layout">
      <div className="grid g3 now-context">
        <LocationCard s={state} />
        <ZoneCard s={state} />
        <ShipCard s={state} />
      </div>

      <div className="grid g2 now-activity">
        <MissionsCard s={state} />
        <SessionCard s={state} />
      </div>

      <div className="panel now-events" role="region" aria-label={t('Bitácora en directo', 'Live logbook')} tabIndex={0}>
        <div className="label"><Activity size={14} aria-hidden /> {t('Bitácora en directo', 'Live logbook')}</div>
        {feedStatus === 'loading' && <div className="empty" role="status">{t('Cargando eventos recientes…', 'Loading recent events…')}</div>}
        {feedStatus === 'error' && <div role="alert">
          <p>{t('No se pudieron cargar los eventos recientes.', 'Could not load recent events.')}</p>
          <button className="chip" onClick={() => setAttempt(n => n + 1)}>{t('Reintentar', 'Retry')}</button>
        </div>}
        {feedStatus === 'ready' && feed.length === 0 && <div className="empty">{t('Aún no ha pasado nada en esta sesión.', 'Nothing has happened this session yet.')}</div>}
        {feed.map((e) => (
          <EventRow key={e.id} e={e} fresh={e.id > baseline} />
        ))}
      </div>
    </div>
  );
}

function LocationCard({ s }: { s: LiveState }) {
  const { t } = useLang();
  const loc = s.location;
  return (
    <div className="panel" role="region" aria-label={t('Ubicación', 'Location')} tabIndex={0}>
      <div className="label"><MapPin size={14} aria-hidden /> {t('Ubicación', 'Location')}</div>
      {loc ? (
        <>
          <div className="big">{loc.name}</div>
          <div className="sub">
            {[loc.body, loc.system].filter(Boolean).join(' · ') || t('Sistema desconocido', 'Unknown system')} · {t('desde las', 'since')} {hhmm(loc.since)}
          </div>
        </>
      ) : (
        <>
          <div className="big faint">{t('En ruta', 'In transit')}</div>
          <div className="sub">{s.lastQt ? t(`Último destino: ${s.lastQt.name}`, `Last destination: ${s.lastQt.name}`) : t('Sin ubicación registrada aún', 'No location recorded yet')}</div>
        </>
      )}
    </div>
  );
}

function ZoneCard({ s }: { s: LiveState }) {
  const { t } = useLang();
  const j = s.jurisdiction;
  const lawless = !!j?.lawless;
  return (
    <div className={`panel ${lawless ? 'warn' : s.armistice ? 'safe' : ''}`} role="region" aria-label={t('Jurisdicción', 'Jurisdiction')} tabIndex={0}>
      <div className="label">
        {lawless ? <ShieldAlert size={14} aria-hidden /> : <ShieldCheck size={14} aria-hidden />} {t('Jurisdicción', 'Jurisdiction')}
      </div>
      <div className="big">{j ? (lawless ? t('Sin ley', 'Lawless') : j.name) : '—'}</div>
      <div className="sub" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
        {s.armistice && <span className="badge green">{t('Armisticio', 'Armistice Zone')}</span>}
        {s.monitored === true && <span className="badge">{t('Espacio vigilado', 'Monitored Space')}</span>}
        {s.monitored === false && <span className="badge amber">{t('Sin vigilancia', 'Unmonitored Space')}</span>}
        {lawless && <span className="badge amber">{t('Precaución', 'Caution')}</span>}
      </div>
    </div>
  );
}

function ShipCard({ s }: { s: LiveState }) {
  const { t } = useLang();
  const ship = s.ship;
  return (
    <div className="panel" role="region" aria-label={t('Nave', 'Ship')} tabIndex={0}>
      <div className="label"><Rocket size={14} aria-hidden /> {t('Nave', 'Ship')}</div>
      {ship ? (
        <>
          <div className="big">{ship.name}</div>
          <div className="sub">
            {ship.own ? t('Tuya', 'Yours') : t(`De ${ship.owner}`, `${ship.owner}'s`)} · {t('a bordo desde las', 'aboard since')} {hhmm(ship.since)}
          </div>
        </>
      ) : (
        <>
          <div className="big faint">{t('A pie', 'On foot')}</div>
          <div className="sub">{t('No estás en ninguna nave', "You're not in a ship")}</div>
        </>
      )}
    </div>
  );
}

function MissionsCard({ s }: { s: LiveState }) {
  const { t } = useLang();
  return (
    <div className="panel now-missions" role="region" aria-label={t('Contratos activos', 'Active contracts')} tabIndex={0}>
      <div className="label"><FileText size={14} aria-hidden /> {t('Contratos activos', 'Active contracts')} · {s.missions.length}</div>
      {s.missions.length === 0 && (
        <div className="empty">{t('Ningún contrato activo. Acepta uno en el mobiGlas del juego.', 'No active contracts. Accept one from your in-game mobiGlas.')}</div>
      )}
      {s.missions.map((m) => (
        <div className="mission" key={m.id}>
          <div className="t">{m.title}</div>
          <ContractGains intel={m.intel} />
          {m.objective ? (
            <div className="o"><Target size={14} aria-hidden /> {m.objective}</div>
          ) : (
            <div className="sub">
              {t('Aceptado a las', 'Accepted at')} {hhmm(m.acceptedAt)}
              {m.objectivesDone
                ? t(` · ${m.objectivesDone} objetivos cumplidos`, ` · ${m.objectivesDone} ${m.objectivesDone === 1 ? 'objective' : 'objectives'} complete`)
                : ''}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function SessionCard({ s }: { s: LiveState }) {
  const { t } = useLang();
  const st = s.stats;
  return (
    <div className="panel now-session" role="region" aria-label={t('Esta sesión', 'This session')} tabIndex={0}>
      <div className="label">
        <Crosshair size={14} aria-hidden /> {t('Esta sesión', 'This session')} {s.startedAt && `· ${duration(s.startedAt, s.endedAt)}`}
      </div>
      <div className="sub now-shard">Shard · {s.shard?.label ?? '—'}</div>
      <div className="stat-grid">
        <Stat v={st.missionsCompleted} k={t('Contratos completados', 'Contracts completed')} tone="good" />
        <Stat v={st.missionsFailed} k={t('Contratos fallidos', 'Contracts failed')} tone={st.missionsFailed ? 'bad' : undefined} />
        <Stat v={st.vehiclesDestroyed} k={t('Naves destruidas', 'Ships destroyed')} />
        <Stat v={st.shipsLost} k={t('Naves perdidas', 'Ships lost')} tone={st.shipsLost ? 'bad' : undefined} />
        <Stat v={st.deaths} k={t('Muertes', 'Deaths')} tone={st.deaths ? 'bad' : undefined} />
        <Stat v={st.qtJumps} k={t('Saltos cuánticos', 'Quantum jumps')} />
        {st.kills > 0 && <Stat v={st.kills} k={t('Bajas', 'Kills')} />}
        {st.rewardsAuec > 0 && <Stat v={st.rewardsAuec} k={t('aUEC en recompensas', 'aUEC in rewards')} tone="good" />}
        {st.spentAuec > 0 && <Stat v={st.spentAuec} k={t('aUEC gastados', 'aUEC spent')} />}
      </div>
    </div>
  );
}

function Stat({ v, k, tone }: { v: number; k: string; tone?: 'good' | 'bad' }) {
  return (
    <div className={`stat ${tone ?? ''}`}>
      <div className="v">{n(v)}</div>
      <div className="k">{k}</div>
    </div>
  );
}

function useTick(ms: number) {
  const [, set] = useState(0);
  useEffect(() => {
    const t = setInterval(() => set((x) => x + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
}
