import { lazy, Suspense } from 'react';
import { Orbit, HeartPulse, Utensils, Droplet } from 'lucide-react';
import { useLang } from '../lang.tsx';
import { blockFresh, GEAR, useTelemetry, type Vital } from '../telemetry.ts';
import { useObservedShip } from './Mfd.tsx';
import './active-vehicle.css';
import models from '../assets/holograms.json';

const Hologram = lazy(() => import('./VehicleHologram.tsx'));
const catalogue = new Set(models);
function modelFor(id: string) {
  let key = id.toLowerCase().replace(/[\s-]+/g, '_').replace(/_\d{8,}$/, '');
  while (key.includes('_')) {
    if (catalogue.has(key)) return key;
    key = key.slice(0, key.lastIndexOf('_'));
  }
}
const makers: Record<string, string> = { aegs: 'Aegis Dynamics', anvl: 'Anvil Aerospace', argo: 'Argo Astronautics', drak: 'Drake Interplanetary', rsi: 'Roberts Space Industries', orig: 'Origin Jumpworks', crus: 'Crusader Industries', grin: 'Greycat Industrial', misc: 'MISC', mrai: 'Mirai', tmbl: 'Tumbril Land Systems', cnou: 'Consolidated Outland', espr: 'Esperia', gaba: 'Gatac', gama: 'Gatac Manufacture', krig: 'Kruger Intergalactic', banu: 'Banu', glsn: 'Grey’s Market', vncl: 'Vanduul', xian: 'Aopoa', xnaa: 'Aopoa' };
const percent = (v: number | null | undefined) => v == null || !Number.isFinite(v) ? null : Math.max(0, Math.min(100, Math.round(v)));
const vital = (v?: Vital) => v && v.max > 0 ? percent(100 * v.current / v.max) : null;
const level = (v?: number | null) => percent(v == null ? null : v <= 1.0001 ? v * 100 : v);
function Gauge({ label, value, segmented }: { label: string; value: number | null; segmented?: boolean }) {
  return <div className={'av-gauge' + (segmented ? ' segmented' : '')} data-level={value == null ? '' : value < 30 ? 'critical' : value < 60 ? 'low' : 'ok'}>
    <span>{label}</span><b>{value == null ? '—' : `${value}%`}</b><i><em style={{ width: `${value ?? 0}%` }} /></i>
  </div>;
}
export function ActiveVehicle() {
  const { t } = useLang();
  const { vehicle: v, freshness } = useObservedShip();
  const { snap, failed } = useTelemetry();
  const current = !failed && snap?.link === 'live';
  const actor = current && blockFresh(snap, 'actor') ? snap?.actor : null;
  const cm = current && blockFresh(snap, 'weapons') ? snap?.weapons?.countermeasures : null;
  const id = v?.className || v?.name || '';
  const model = modelFor(id);
  const title = t('Vehículo activo', 'Active vehicle');
  const mode = ['', 'NAV', 'SCM', 'STEALTH'][v?.masterMode ?? 0];
  const quantum = ['', '', '', t('Alineando', 'Aligning'), t('En tránsito', 'Traveling'), t('Enfriando', 'Cooldown')][v?.quantumState ?? 0];
  const name = (v?.name || id).replace(/_\d{8,}$/, '').replace(/^[A-Z]{3,4}_/, '').replaceAll('_', ' ');
  const gear = GEAR[v?.gear ?? 0];
  return <section className="ship-column av" aria-label={title}>
    <header><Orbit aria-hidden size={22} /><h2>{title}</h2><small>{['', t('Nave', 'Ship'), t('Terrestre', 'Ground'), 'Gravlev', t('Barco', 'Boat')][v?.type ?? 0]}</small></header>
    <div className="av-chips">{[freshness === 'stale' && t('Lectura desactualizada', 'Stale reading'), mode,
      v?.doorLock === 1 && t('Puertas desbloqueadas', 'Doors unlocked'), v?.doorLock === 2 && t('Puertas bloqueadas', 'Doors locked'),
      quantum && `QT · ${quantum}`].filter(Boolean).map(chip => <span key={String(chip)}>{chip}</span>)}</div>
    {model && v ? <Suspense fallback={<div className="av-viewer" />}><Hologram key={model} model={model}
      motion={{ heading: v.heading, speed: v.speed, climb: v.verticalSpeed }} /></Suspense>
      : <div className="av-viewer"><span>{v ? t('Modelo 3D no disponible', '3D model unavailable') : t('Sin vehículo activo', 'No active vehicle')}</span></div>}
    <footer><strong>{name || '—'}</strong><small>{v?.manufacturer || makers[id.toLowerCase().split(/[_ ]/)[0]!] || '—'}</small>
      <div className="av-gear">{gear ? t(...gear) : t('Tren: —', 'Gear: —')}</div>
      <div className="av-readings"><div>
        {!!cm?.length && v && v.type !== 2 && <div className="av-cm">DECOY <b>{cm.find(c => c.type === 1)?.amount ?? '—'}</b> · NOISE <b>{cm.find(c => c.type === 2)?.amount ?? '—'}</b></div>}
        <Gauge label={t('Casco', 'Hull')} value={level(v?.hull)} segmented />
        <Gauge label={t('Escudos', 'Shields')} value={level(v?.shields)} segmented />
      </div><div className="av-vitals">
        <HeartPulse /><Gauge label={t('Salud', 'Health')} value={vital(actor?.health)} />
        <Utensils /><Gauge label={t('Nutrición', 'Nutrition')} value={vital(actor?.hunger)} />
        <Droplet /><Gauge label={t('Hidratación', 'Hydration')} value={vital(actor?.thirst)} />
      </div></div>
    </footer>
  </section>;
}
