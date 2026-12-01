import { useEffect, useRef, useState } from 'react';
import { plannerCatalog, findPlannerRows, includesMode, actionName, type Gesture, type PlannerRow, type PlannerSide } from '../../../modules/planner/consult.ts';
import type { PlannerBridge, PlannerSnapshot, ProfileKind } from '../../../shared/planner-ipc.ts';
import { useLang, useTheme, type Translate } from '../lang';
import { THEMES } from '../theme';
import { acquireStream } from '../stream';
import { PlannerPhoto } from './PlannerPhoto';
import './planner.css';

declare global { interface Window { commandglassPlanner: PlannerBridge } }
const empty: PlannerSnapshot = { paths: {}, errors: {}, rows: [], modes: [] };
const views: Record<string, [string, string]> = {
  thumb: ['General', 'Overview'], face: ['Frontal', 'Front'], index: ['Lateral', 'Side'], trigger: ['Gatillo', 'Trigger'],
  angled: ['Angular', 'Angled'], front: ['Frontal', 'Front'],
};

function useProfiles() {
  const [data, setData] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const revision = useRef(0);
  async function refresh(kind?: ProfileKind) {
    const id = ++revision.current;
    setBusy(true);
    setError('');
    try {
      const bridge = window.commandglassPlanner;
      const result = await (kind ? bridge.choose(kind) : bridge.read());
      if (id !== revision.current || result.status === 204) return;
      if (result.status !== 200) throw new Error((result.body as { error: string }).error);
      setData(result.body as PlannerSnapshot);
    } catch (e) { if (id === revision.current) setError(String(e)); }
    finally { if (id === revision.current) setBusy(false); }
  }
  useEffect(() => {
    const { stream, release } = acquireStream();
    const open = () => { void refresh(); };
    const lost = () => { revision.current++; setError('Offline'); setBusy(false); };
    stream.addEventListener('open', open);
    stream.addEventListener('error', lost);
    open();
    return () => {
      revision.current++;
      stream.removeEventListener('open', open); stream.removeEventListener('error', lost); release();
    };
  }, []);
  return { data, busy, error, refresh };
}

export function Planner({ onBack }: { onBack: () => void }) {
  const { t } = useLang();
  const { theme } = useTheme();
  const { data, busy, error, refresh } = useProfiles();
  const [side, setSide] = useState<PlannerSide>('L');
  const [viewId, setView] = useState('thumb');
  const [zone, setZone] = useState('a1');
  const [entry, setEntry] = useState('');
  const [entries, setEntries] = useState(false);
  const [search, setSearch] = useState('');
  const [requestedContext, setContext] = useState('');
  const [modeName, setMode] = useState('');
  const [compare, setCompare] = useState(true);
  const [hover, highlight] = useState('');
  const [zoom, setZoom] = useState(1);
  const [pngError, setPngError] = useState(false);
  const device = plannerCatalog.find(d => d.side === side)!;
  const view = device.views.find(v => v.id === viewId) ?? device.views[0]!;
  const mode = data.modes.find(m => m.name === modeName) ?? data.modes[0];
  const allModes = modeName === '*';
  const canCompare = !allModes && !mode?.modifier && data.modes.some(m => m.modifier);
  const layers = data.rows.filter(r => includesMode(allModes ? undefined : mode, compare, r));
  const contexts = [...new Set([...(data.contexts ?? []), ...data.rows.map(r => r.context)].filter(Boolean))].sort();
  const context = contexts.includes(requestedContext) ? requestedContext : '';
  const rows = findPlannerRows(layers, { side, context, search });
  const profileEntries = [...new Map(rows.map(row => [row.key, row])).values()];
  const showEntries = entries || !!search.trim();
  const chosen = showEntries ? profileEntries.find(r => r.key === entry) : undefined;
  const listing = showEntries && !chosen;
  const chains = rows.filter(r => r.state !== 'empty');
  const detail = showEntries ? chains.filter(r => r.key === chosen?.key) : chains.filter(r => r.side === side && r.zone === zone);
  const title = (r: PlannerRow) => `${r.kind.toUpperCase()} ${r.number}`;
  const sideName = (s: PlannerSide) => s === 'L' ? t('Izquierda', 'Left') : s === 'R' ? t('Derecha', 'Right') : 'SEM';
  function revealZone(owner: PlannerSide, value: string) {
    const target = plannerCatalog.find(d => d.side === owner)!;
    const current = target.views.find(v => v.id === view.id);
    const visible = (v: typeof view) => v.hotspots.some(s => s.zone === value);
    setView(current && visible(current) ? current.id : (target.views.find(visible) ?? current ?? target.views[0]!).id);
    if (owner !== side) { setSide(owner); setZoom(1); highlight(''); }
    setZone(value);
  }
  function selectZone(value: string) {
    revealZone(side, value); setEntries(false); setSearch('');
  }
  function chooseSide(value: PlannerSide) {
    setSide(value); setView(value === 'SEM' ? 'front' : 'thumb'); setZone('a1'); setZoom(1);
    setEntries(value === 'SEM'); setSearch(''); setEntry(''); highlight('');
  }
  const adjust = (delta: number) => setZoom(v => Math.max(.7, Math.min(2, v + delta)));
  const activeZone = showEntries ? chosen?.zone ?? '' : zone;
  function searchInputs(value: string) {
    setSearch(value); setEntry('');
    if (!value.trim() || findPlannerRows(layers, { side, context, search: value }).length) return;
    const first = findPlannerRows(layers, { context, search: value })[0];
    if (first) { setSide(first.side); setView(first.side === 'SEM' ? 'front' : 'thumb'); setZoom(1); }
  }
  const hasError = error || Object.keys(data.errors).length > 0;
  return <main className="desk planner" data-theme={theme}>
    <header><div className="planner-heading"><img src={THEMES[theme].logo} alt={`${THEMES[theme].label} logo`} />
      <div><small>COMMANDGLASS / {t('AJUSTES', 'SETTINGS')}</small><h1>SC Control Planner</h1></div></div>
      <div className="planner-buttons">
        <button onClick={onBack}>← {t('Ajustes', 'Settings')}</button>
        <button disabled={busy} onClick={() => void refresh('citizen')}>{t('Importar SC', 'Import SC')}</button>
        <button disabled={busy} onClick={() => void refresh('gremlin')}>{t('Importar Gremlin', 'Import Gremlin')}</button>
        <button disabled={busy} onClick={() => void refresh()}>{t('Recargar', 'Reload')}</button>
        <button onClick={async () => {
          try { setPngError((await window.commandglassPlanner.exportPng()).status >= 400); }
          catch { setPngError(true); }
        }}>PNG</button>
      </div>
    </header>
    <div className="planner-toolbar"><nav>{plannerCatalog.map(d => <button key={d.side} aria-pressed={side === d.side}
      onClick={() => chooseSide(d.side)}>{sideName(d.side)}</button>)}</nav>
      <label>{t('Modo Gremlin', 'Gremlin mode')}<select aria-label={t('Modo Gremlin', 'Gremlin mode')}
        value={allModes ? '*' : mode?.name ?? ''} onChange={e => setMode(e.target.value)}>
        {!mode && <option value="">—</option>}{data.modes.map(m => <option key={m.name}>{m.name}</option>)}
        {mode && <option value="*">{t('Todos los modos', 'All modes')}</option>}</select></label>
      <label className="compare"><input type="checkbox" disabled={!canCompare} checked={compare} onChange={e => setCompare(e.target.checked)} />{t('Ver también +MOD', 'Compare +MOD')}</label>
      <label>{t('Contexto', 'Context')}<select aria-label={t('Contexto', 'Context')} value={context} onChange={e => setContext(e.target.value)}>
        <option value="">{t('Todos los contextos', 'All contexts')}</option>{contexts.map(c => <option key={c} value={c}>{contextName(c, t)}</option>)}</select></label>
      <label>{t('Buscar acción o entrada', 'Search action or input')}<input type="search" value={search} onChange={e => searchInputs(e.target.value)} /></label>
    </div>
    <div className="planner-paths">{(['citizen', 'gremlin'] as const).map(k => <span key={k} title={data.paths[k]}>
      {k === 'citizen' ? 'SC' : 'Gremlin'}: {data.paths[k] || '—'}</span>)}</div>
    {(hasError || pngError) && <aside role="alert">{pngError ? t('No se pudo exportar PNG', 'PNG export failed') :
      t('Lectura fallida o desactualizada', 'Profile read failed or is out of date')}: {error || Object.entries(data.errors).map(([k, v]) => `${k}: ${v}`).join(' · ')}</aside>}
    <div className="planner-columns">
      <section className="planner-list" aria-label={t('Controles', 'Controls')}><h2>{t('Controles', 'Controls')}</h2>
        <button aria-pressed={showEntries} onClick={() => { setEntries(true); setEntry(''); }}>{t('Entradas del perfil', 'Profile inputs')}</button>
        <div className="planner-scroll">{device.zones.map(z => <button key={z} aria-pressed={!showEntries && zone === z}
          onMouseEnter={() => highlight(z)} onMouseLeave={() => highlight('')} onClick={() => selectZone(z)}>
           {z.toUpperCase()}<small>{chains.filter(r => r.side === side && r.zone === z).length} {t('acciones', 'actions')}</small></button>)}</div>
      </section>
      <section className="planner-hardware"><h2>{side === 'SEM' ? 'GNX SEM' : `Gladiator NXT · ${sideName(side)}`}</h2>
        <small>{t('Selecciona una zona de la imagen para consultar sus acciones.', 'Select a photo label to see its actions.')}</small>
        <PlannerPhoto view={view} mirrored={device.mirrored} zoom={zoom} adjust={adjust} zone={activeZone} select={selectZone} hover={hover} highlight={highlight} />
        <small>{t('Plantilla física VCP · Las ubicaciones inferidas son propuestas.', 'VCP physical template · Inferred locations are proposals.')}
          {side === 'L' && ` ${t('El adaptador Omnithrottle no está representado.', 'Omnithrottle adapter not shown.')}`}</small>
        <nav>{device.views.map(v => <button key={v.id} aria-pressed={v.id === view.id} onClick={() => setView(v.id)}>{t(...views[v.id]!)}</button>)}
          <button aria-label={t('Reducir zoom', 'Zoom out')} onClick={() => adjust(-.15)}>−</button>
          <button aria-label={t('Ampliar zoom', 'Zoom in')} onClick={() => adjust(.15)}>+</button></nav>
      </section>
      <section aria-label={t('Asignaciones', 'Assignments')} className="planner-detail"><small>{t('Asignaciones', 'Assignments')}</small>
        <h2>{chosen ? title(chosen) : listing ? t('Entradas del perfil', 'Profile inputs') : zone.toUpperCase()}</h2>
        <div className="planner-scroll" key={`${side}:${activeZone}:${entry}`}>
          {side === 'SEM' && listing && <p>{t('Las candidatas son entradas del dispositivo combinado cuya ubicación en el SEM no se ha identificado.',
            'Candidates belong to the combined device; their position on the SEM has not been identified.')}</p>}
          {chosen && <div><button onClick={() => setEntry('')}>← {t('Entradas del perfil', 'Profile inputs')}</button>
            <p>{chosen.device} · {chosen.semCandidate ? t('Candidata SEM', 'SEM candidate') : chosen.zone.toUpperCase()}</p></div>}
          {listing && <div className="planner-entries">{profileEntries.map(r => <button key={r.key}
            onClick={() => {
              setEntry(r.key);
               if (r.zone !== 'unplaced') revealZone(r.side, r.zone);
            }}>{title(r)} · {r.device} · {r.semCandidate ? t('Candidata SEM', 'SEM candidate') : r.zone.toUpperCase()}
              <small>{(r.action && t(r.actionLabel, actionName(r.action))) || r.hint || r.output}</small></button>)}</div>}
          {detail.map((r, i) => <Assignment key={`${r.key}:${r.mode}:${i}`} row={r} />)}
          {!detail.length && !(listing && profileEntries.length > 0) && <p>{hasError ? t('Lectura no disponible', 'Reading unavailable') : !data.paths.gremlin ?
            t('Importa tu perfil de Joystick Gremlin.', 'Import your Joystick Gremlin profile.') : t('No hay acciones coincidentes.', 'No matching actions.')}</p>}
        </div>
      </section>
    </div>
    <footer>{profileEntries.length} {t('entradas físicas', 'physical inputs')} · {chains.length} {t('cadenas', 'chains')} · {
      chains.filter(r => r.state !== 'resolved' && r.state !== 'local-action' && r.state !== 'disabled').length} {t('pendientes', 'pending')} · {t('vJoy → js confirmado', 'vJoy → js confirmed')}</footer>
  </main>;
}

function Assignment({ row: r }: { row: PlannerRow }) {
  const { t, lang } = useLang();
  const direction = directions[r.direction];
  return <article className={`planner-assignment ${r.layer}`}>
    <small>{r.layer === 'modifier' ? t('+MOD · CON MODIFICADOR', '+MOD · MODIFIER') : t('SIN MODIFICADOR', 'NO MODIFIER')}</small>
    <strong>{r.kind.toUpperCase()} {r.number} {direction && `· ${t(...direction)}`}</strong>
    <span>{r.locationSource === 'saved-placement' ? t('Ubicación confirmada', 'Confirmed location') :
      r.zone === 'unplaced' ? t('Sin ubicar', 'Unplaced') : t('Ubicación propuesta', 'Proposed location')}</span>
    <h3>{t(r.actionLabel, actionName(r.action)) || (lang === 'es' ? r.output : english(r.output))}</h3>
    <span>{r.mode}{r.sourceMode !== r.mode && ` · ${t('Heredada de', 'Inherited from')} ${r.sourceMode}`}</span>
    <span>{r.gesture.map(g => gestureName(g, t)).join(' · ')} {r.context && `· ${contextName(r.context, t)}`}</span>
    <span>{lang === 'es' ? r.output : english(r.output)}</span>{r.state !== 'resolved' && <b>{t(...states[r.state])}</b>}
    <details><summary>{t('Cadena y nombre original', 'Chain and original name')}</summary>
      <code>{[r.device, r.key, r.hint, ...r.trace, r.output, r.action].filter(Boolean).join('\n')}</code></details>
  </article>;
}

function contextName(context: string, t: Translate) {
  if (context === 'Ratón') return t(context, 'Mouse');
  if (context === 'Teclado') return t(context, 'Keyboard');
  return context;
}

function gestureName(g: Gesture, t: Translate) {
  switch (g.kind) {
    case 'press': return t('Al pulsar', 'On press');
    case 'release': return t('Al soltar', 'On release');
    case 'press-also-held': return t('Al pulsar (también al mantener)', 'On press (also when held)');
    case 'tap': return `${t('Toque al soltar', 'Tap on release')} (< ${g.threshold} s)`;
    case 'hold': return `${t('Mantener', 'Hold')} (≥ ${g.threshold} s; ${t('al alcanzar umbral', 'at threshold')})`;
    case 'double-tap': return t('Doble pulsación', 'Double tap');
    case 'macro': return 'Macro';
    case 'direction':
    case 'activation': return g.value;
  }
}

const directions: Record<string, [string, string]> = {
  up: ['↑ Arriba', '↑ Up'], right: ['→ Derecha', '→ Right'], down: ['↓ Abajo', '↓ Down'],
  left: ['← Izquierda', '← Left'], 'press-in': ['● Pulsación central', '● Center press'],
};

const states: Record<Exclude<PlannerRow['state'], 'resolved'>, [string, string]> = {
  empty: ['Sin acciones', 'No actions'],
  'proposed-equivalence': ['Equivalencia propuesta', 'Proposed equivalence'],
  'missing-equivalence': ['Sin equivalencia vJoy', 'No vJoy equivalence'],
  'missing-profile': ['Falta el perfil de Star Citizen', 'Star Citizen profile unavailable'],
  'missing-binding': ['Sin rebind explícito', 'No explicit rebind'],
  'unsupported-output': ['Salida no reconocida', 'Unsupported output'],
  'invalid-reference': ['Referencia incompleta', 'Incomplete reference'],
  'local-action': ['Acción local', 'Local action'],
  'unresolved-game-action': ['Acción del juego sin resolver', 'Unresolved game action'],
  'partial-macro': ['Macro parcial', 'Partial macro'],
  'unsupported-action': ['Acción no reconocida', 'Unsupported action'],
  disabled: ['Desactivada', 'Disabled'],
};

function english(output: string) {
  return output.replace('Modo:', 'Mode:').replace('Ratón:', 'Mouse:').replace('dirección', 'direction').replace('Desactivada:', 'Disabled:')
    .replace('Alt derecho', 'Right Alt').replace('Alt izquierdo', 'Left Alt').replace('Tecla scan-code', 'Key scan-code');
}
