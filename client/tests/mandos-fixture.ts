import type { Page } from '@playwright/test';
import type { BoundAction } from '../src/types';
import { isolate, liveFixture } from './edge-fixture';

const groups: Record<string, string[]> = {
  spaceship_movement: ['v_ifcs_vector_decoupling_toggle', 'v_vtol_toggle', 'v_toggle_landing_system', 'v_atc_request', 'v_autoland', 'v_atc_loading_area_request', 'v_master_mode_cycle_long'],
  lights_controller: ['v_lights'],
  spaceship_general: ['v_toggle_all_portlocks', 'v_flightready', 'v_self_destruct'],
  spaceship_target_hailing: ['v_target_hail'],
  spaceship_docking: ['v_toggle_docking_request'],
  seat_general: ['v_toggle_scan_mode', 'v_light_amplification_toggle', 'v_emergency_exit', 'v_eject'],
  spaceship_radar: ['v_invoke_ping'],
  spaceship_power: ['v_power_toggle', 'v_power_toggle_shields', 'v_power_toggle_weapons', 'v_engineering_assignment_reset',
    ...['weapons', 'engine', 'shields'].flatMap(x => [`v_engineering_assignment_${x}_increase`, `v_engineering_assignment_${x}_decrease`])],
  default: ['pl_exit', 'toggle_chat'],
  spaceship_hud: ['visor_wipe', 'mobiglas', 'v_starmap'],
  spaceship_targeting: ['v_look_ahead_enable', 'v_target_unlock', 'v_target_remove_all_pins', 'v_auto_targeting_toggle_long',
    ...[1, 2, 3].flatMap(n => [`v_target_toggle_lock_index_${n}`, `v_target_toggle_pin_index_${n}`])],
  vehicle_mfd: ['v_mfd_interact_cycle_forwards_short'],
  spaceship_quantum: ['v_toggle_qdrive_engagement'],
  spaceship_weapons: ['v_weapon_gimbals_state_toggle', 'v_weapon_aim_type_cycle'],
  spaceship_defensive: ['v_weapon_countermeasure_decoy_launch', 'v_weapon_countermeasure_noise_launch', 'v_weapon_countermeasure_decoy_burst_increase', 'v_weapon_countermeasure_decoy_burst_decrease'],
  ui_notification: ['ui_notification_accept', 'ui_notification_decline'],
  player: ['downedRevivalRequest', 'force_respawn'],
};
export const holdId = 'spaceship_power.v_engineering_assignment_engine_increase';
export const combatHoldId = 'spaceship_power.v_engineering_assignment_weapons_increase';
export const longLabel = 'Request clearance for the designated cargo loading area';
export const baseActions: BoundAction[] = Object.entries(groups).flatMap(([map, names]) => names.map(name => ({
  id: `${map}.${name}`, map, name,
  label: name === 'v_atc_loading_area_request' ? longLabel : name.replace(/^v_/, '').replaceAll('_', ' '),
  description: null, keys: ['k'], keyLabels: ['K'], sendable: true,
  mode: [holdId, combatHoldId, 'spaceship_radar.v_invoke_ping', 'spaceship_defensive.v_weapon_countermeasure_noise_launch'].includes(`${map}.${name}`) ? 'hold' : 'tap',
  plan: { holdMs: 50, taps: 1, momentary: true }, custom: false,
})));
export async function controlsFixture(page: Page, extra: BoundAction[] = []) {
  await isolate(page);
  await liveFixture(page);
  // Drive the existing SSE boundary during an active gesture.
  await page.addInitScript(() => {
    const FixtureStream = window.EventSource;
    window.EventSource = class extends FixtureStream {
      constructor(url: string | URL, options?: EventSourceInit) {
        super(url, options);
        window.addEventListener('fixture-state', event => {
          this.dispatchEvent(new MessageEvent('state', { data: JSON.stringify((event as CustomEvent).detail) }));
        });
      }
    };
  });
  const actions = [...baseActions, ...extra];
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: {
    maps: [{ name: 'fixture', label: 'Fixture', category: 'flight', actions }],
    extractedAt: '', userProfile: null, userProfileChangedAt: null,
  } } }));
  await page.route('**/api/controls/focus', route => route.fulfill({ json: { focused: true, foreground: 'Fixture' } }));
  const sent: { id: string; phase: string; confirm: boolean }[] = [];
  await page.route('**/api/controls/send', route => {
    sent.push(route.request().postDataJSON());
    return route.fulfill({ json: { ok: true } });
  });
  return sent;
}
