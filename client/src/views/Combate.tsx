import { Crosshair, Gavel, Rocket, Skull, Swords } from 'lucide-react';
import { BlockHeader } from '../components/BlockHeader.tsx';
import { useEffect, useState } from 'react';
import { ago, day, hhmm, n } from '../format.ts';
import { useLang } from '../lang.tsx';
import { getJson, useLive } from '../live.tsx';
import './combate.css';

/** Combate y ley: quién te derriba, qué derribas tú, de qué mueres y tus delitos. */

interface Ranked {
  key: string;
  n: number;
}

interface CombatSummary {
  shipsLost: number;
  vehiclesDestroyed: number;
  deaths: number;
  kills2025: number;
  lostBy: Ranked[];
  lostReasons: Ranked[];
  lostShips: Ranked[];
  destroyedShips: Ranked[];
  deathCauses: Ranked[];
  crimes: { ts: string; crime: string; against: string | null }[];
  crimeTypes: Ranked[];
  feed: { id: number; ts: string; type: string; summary: string; tone: 'bad' | 'good' | 'neutral' }[];
}

function Bars({ items, tone, empty }: { items: Ranked[]; tone: 'bad' | 'good' | 'neutral'; empty: string }) {
  if (!items.length) return <div className="empty">{empty}</div>;
  const max = Math.max(...items.map((i) => i.n));
  return (
    <>
      {items.map((i) => (
        <div key={i.key} className="kind-row static">
          <span className="kind-name">{i.key}</span>
          <span className="kind-bar" aria-hidden>
            <span className={tone === 'bad' ? 'bad' : tone === 'good' ? 'ok' : 'rest'} style={{ width: `${(100 * i.n) / max}%` }} />
          </span>
          <span className="kind-num">{n(i.n)}</span>
        </div>
      ))}
    </>
  );
}

export function Combate() {
  const { t } = useLang();
  const { liveEvents } = useLive();
  const [d, setD] = useState<CombatSummary | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const lastCombat = liveEvents.find((e) => e.category === 'combat' || e.type === 'health.death')?.id ?? 0;
  useEffect(() => {
    let active = true;
    setError(false);
    getJson<CombatSummary>('/api/combat').then(value => {
      if (active) setD(value);
    }).catch(() => {
      if (active) setError(true);
    });
    return () => { active = false; };
  }, [lastCombat, attempt]);

  const failure = error && <div className="combat-error">
    <p role="alert">{t('No se pudo cargar el combate.', 'Could not load combat.')}</p>
    <button className="chip" onClick={() => setAttempt(value => value + 1)}>{t('Reintentar', 'Retry')}</button>
  </div>;

  if (!d) return <div className="combat-layout"><div className="panel combat-summary">{failure || <div className="empty" role="status">{t('Cargando combate…', 'Loading combat…')}</div>}</div></div>;

  return (
    <div className="stack combat-layout">
      <section className="panel headed-panel combat-summary" aria-label={t('Resumen de combate', 'Combat summary')}>
        <BlockHeader icon={Swords}>{t('Desde que hay registro', 'Since logging began')}</BlockHeader>
        <div className="panel-body">
        {failure}
        <div className="grid g4">
          <div className="stat good"><div className="v">{n(d.vehiclesDestroyed)}</div><div className="k">{t('naves destruidas', d.vehiclesDestroyed === 1 ? 'ship destroyed' : 'ships destroyed')}</div></div>
          <div className="stat bad"><div className="v">{n(d.shipsLost)}</div><div className="k">{t('naves perdidas', d.shipsLost === 1 ? 'ship lost' : 'ships lost')}</div></div>
          <div className="stat bad"><div className="v">{n(d.deaths)}</div><div className="k">{t('muertes', d.deaths === 1 ? 'death' : 'deaths')}</div></div>
          <div className="stat"><div className="v">{n(d.kills2025)}</div><div className="k">{t('bajas a pie (registro de 2025)', `on-foot ${d.kills2025 === 1 ? 'kill' : 'kills'} (2025 log)`)}</div></div>
        </div>
        </div>
      </section>

      <div className="grid g2 combat-pair">
        <section className="panel headed-panel" tabIndex={0} aria-label={t('Quién te derriba', 'Who shoots you down')}>
          <BlockHeader icon={Skull}>{t('Quién te ha destruido la nave', 'Who has destroyed your ship')}</BlockHeader>
          <div className="panel-body">
          <Bars items={d.lostBy} tone="bad" empty={t('Nadie te ha destruido una nave todavía.', 'Nobody has destroyed one of your ships yet.')} />
          <h3 className="brief-h">{t('Por qué', 'Why')}</h3>
          <Bars items={d.lostReasons} tone="neutral" empty="—" />
          </div>
        </section>
        <section className="panel headed-panel" tabIndex={0} aria-label={t('Qué derribas', 'What you shoot down')}>
          <BlockHeader icon={Crosshair}>{t('Lo que más has destruido', "What you've destroyed most")}</BlockHeader>
          <div className="panel-body">
          <Bars items={d.destroyedShips} tone="good" empty={t('Aún no has destruido ninguna nave.', "You haven't destroyed any ships yet.")} />
          </div>
        </section>
      </div>

      <div className="grid g2 combat-pair">
        <section className="panel headed-panel" tabIndex={0} aria-label={t('Naves perdidas', 'Ships lost')}>
          <BlockHeader icon={Rocket}>{t('Naves que has perdido', "Ships you've lost")}</BlockHeader>
          <div className="panel-body">
          <Bars items={d.lostShips} tone="bad" empty={t('No has perdido ninguna nave.', "You haven't lost any ships.")} />
          {d.deathCauses.length > 0 && (
            <>
              <h3 className="brief-h">{t('De qué has muerto (registro de 2025)', 'What killed you (2025 log)')}</h3>
              <Bars items={d.deathCauses} tone="neutral" empty="—" />
            </>
          )}
          </div>
        </section>
        <section className="panel headed-panel" tabIndex={0} aria-label={t('Ley', 'Law')}>
          <BlockHeader icon={Gavel}>{t('Ley y CrimeStat', 'Law & CrimeStat')}</BlockHeader>
          <div className="panel-body">
          {d.crimes.length === 0 ? (
            <div className="empty">{t('Expediente limpio: ningún delito registrado.', 'Clean record: no crimes logged.')}</div>
          ) : (
            <>
              <Bars items={d.crimeTypes} tone="bad" empty="—" />
              <h3 className="brief-h">{t('Últimos delitos', 'Recent crimes')}</h3>
              {d.crimes.slice(0, 10).map((c, i) => (
                <div key={i} className="kv">
                  <span>{c.crime}{c.against ? <span className="faint"> · {t('contra', 'against')} {c.against}</span> : null}</span>
                  <span className="faint">{ago(c.ts)}</span>
                </div>
              ))}
            </>
          )}
          </div>
        </section>
      </div>

      <section className="panel headed-panel combat-history" tabIndex={0} aria-label={t('Historial de combate', 'Combat history')}>
        <BlockHeader icon={Swords}>{t('Historial de combate', 'Combat history')}</BlockHeader>
        <div className="panel-body">
        {d.feed.length === 0 && <div className="empty">{t('Sin combates registrados.', 'No combat recorded.')}</div>}
        {d.feed.slice(0, 40).map((f, i) => {
          const prev = d.feed[i - 1];
          return (
            <div key={f.id}>
              {(!prev || day(prev.ts) !== day(f.ts)) && <div className="day-head in-panel">{day(f.ts)}</div>}
              <div className={`kv combat-row ${f.tone}`}>
                <span>{f.summary}</span>
                <span className="faint">{hhmm(f.ts)}</span>
              </div>
            </div>
          );
        })}
        </div>
      </section>
    </div>
  );
}
