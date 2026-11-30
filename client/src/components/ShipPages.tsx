import { useState } from 'react';
import type { MfdAction } from './Mfd.tsx';
import { useLang } from '../lang.tsx';
import './ship-pages.css';

const pages = [
  { id: 'configuration', es: 'Configuración', en: 'Configuration' },
  { id: 'mining', es: 'Minería', en: 'Mining' },
  { id: 'salvage', es: 'Chatarreo', en: 'Salvage' },
] as const;
type ShipPage = typeof pages[number]['id'];
const STORE = 'cg-ship-mfd-page';
const setting = (id: string, es: string, en: string) => ({ id, es, en });
const industrial = setting('seat_general.v_cycle_industrial_mode', 'Modo industrial', 'Industrial mode');
const settings: Record<ShipPage, ReturnType<typeof setting>[]> = {
  configuration: [
    setting('spaceship_weapons.v_weapon_gimbals_state_toggle', 'Gimbals', 'Gimbals'),
    setting('spaceship_weapons.v_weapon_aim_type_cycle', 'Modo de apuntado', 'Aim mode'),
    setting('spaceship_weapons.v_weapon_staggered_fire_toggle', 'Disparo escalonado', 'Staggered fire'),
    setting('spaceship_weapons.v_weapon_pip_toggle_lead_lag', 'PIP adelantado/atrasado', 'Lead/lag PIP'),
    setting('spaceship_targeting.v_look_ahead_enable', 'Look Ahead', 'Look Ahead'),
    setting('spaceship_movement.v_flight_advanced_hud_toggle', 'HUD avanzado', 'Advanced HUD'),
  ],
  mining: [
    industrial,
    setting('spaceship_mining.v_toggle_mining_laser_type', 'Tipo de láser', 'Laser type'),
    setting('spaceship_mining.v_mining_use_consumable1', 'Consumible 1', 'Consumable 1'),
    setting('spaceship_mining.v_mining_use_consumable2', 'Consumible 2', 'Consumable 2'),
    setting('spaceship_mining.v_mining_use_consumable3', 'Consumible 3', 'Consumable 3'),
    setting('spaceship_mining.v_mining_use_permanent_modifier', 'Modificador permanente', 'Permanent modifier'),
  ],
  salvage: [
    industrial,
    setting('spaceship_salvage.v_salvage_focus_all_heads', 'Todos los cabezales', 'All heads'),
    setting('spaceship_salvage.v_salvage_focus_left', 'Cabezal izquierdo', 'Left head'),
    setting('spaceship_salvage.v_salvage_focus_right', 'Cabezal derecho', 'Right head'),
    setting('spaceship_salvage.v_salvage_toggle_gimbal_mode', 'Modo gimbal', 'Gimbal mode'),
    setting('spaceship_salvage.v_salvage_reset_gimbal', 'Restablecer gimbal', 'Reset gimbal'),
    setting('spaceship_salvage.v_salvage_decrease_beam_spacing', 'Reducir separación', 'Decrease spacing'),
    setting('spaceship_salvage.v_salvage_increase_beam_spacing', 'Aumentar separación', 'Increase spacing'),
    setting('spaceship_salvage.v_salvage_toggle_beam_spacing_axis', 'Eje de separación', 'Spacing axis'),
  ],
};
function loadPage() {
  try {
    const saved = sessionStorage.getItem(STORE) ?? localStorage.getItem(STORE);
    const page = pages.find(page => page.id === saved)?.id ?? 'configuration';
    sessionStorage.setItem(STORE, page);
    return page;
  } catch { return 'configuration'; }
}

/** Local navigation never sends the game's MFD-cycle actions. */
export function ShipPages({ action: Action, context, onContextChange }: {
  action: MfdAction; context: number; onContextChange: () => void;
}) {
  const [selected, setSelected] = useState(loadPage);
  const [part, setPart] = useState(0);
  const { t } = useLang();
  const page = pages.find(page => page.id === selected)!;
  const entries = settings[selected];
  const parts = Math.ceil(entries.length / 6);
  return <section className="ship-pages" aria-label={t('MFD local de nave', 'Ship local MFD')}>
    <h1>{t(page)}</h1>
    <div className="ship-page-settings" key={`${selected}-${part}-${context}`}>
      {entries.slice(part * 6, part * 6 + 6).map(entry =>
        <Action key={entry.id} btn={{ id: entry.id }} fallbackLabel={t(entry)} />)}
    </div>
    {parts > 1 && <nav className="ship-pages-nav" aria-label={t('Ajustes secundarios', 'Secondary settings')}>
      <button type="button" aria-label={t('Ajustes anteriores', 'Previous settings')} onClick={() => {
        onContextChange(); setPart((part + parts - 1) % parts);
      }}>‹</button>
      <span>{part + 1} / {parts}</span>
      <button type="button" aria-label={t('Ajustes siguientes', 'Next settings')} onClick={() => {
        onContextChange(); setPart((part + 1) % parts);
      }}>›</button>
    </nav>}
    <nav className="ship-pages-nav ship-pages-primary" aria-label={t('Páginas del MFD de nave', 'Ship MFD pages')}>
      {pages.map(entry => <button type="button" key={entry.id} aria-current={selected === entry.id ? 'page' : undefined}
        onClick={() => {
          if (entry.id === selected) return;
          onContextChange();
          setSelected(entry.id);
          setPart(0);
           try { sessionStorage.setItem(STORE, entry.id); } catch { /* storage unavailable */ }
        }}>{t(entry)}</button>)}
    </nav>
  </section>;
}
