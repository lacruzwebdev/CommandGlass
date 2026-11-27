import type { Page } from '@playwright/test';
import type { BoundAction } from '../src/types';
import { controlsFixture } from './mandos-fixture';

const groups: Record<string, string[]> = {
  player: ['toggle_lowered', 'weapon_change_firemode', 'customize', 'thirdperson', 'free_thirdperson_camera', 'toggleAttachHelmet', 'toggle_flashlight', 'visor_wipe', 'weapon_zeroing_increase', 'weapon_zeroing_decrease', 'ammoRepool', 'select_primary_pit', 'select_secondary_pit', 'select_sidearm_pit', 'select_gadget_pit', 'selectUnarmedCombat', 'select_meleeweapon_pit', 'holster'],
  player_choice: ['pc_pit_inventory', 'pc_interaction_mode', 'pc_qs_consumables', 'pc_qs_grenades', 'pc_personal_thought', 'pc_pit_miningmode_actions'],
  player_emotes: ['emote_wave', 'emote_salute', 'emote_clap', 'emote_point', 'emote_come', 'emote_wait', ...['forward', 'stop', 'yes', 'no', 'left', 'right'].map(x => `emote_cs_${x}`)],
  seat_general: ['v_cycle_industrial_mode'],
  spaceship_mining: ['v_jettison_volatile_cargo', 'v_mining_use_consumable1', 'v_mining_use_consumable2', 'v_mining_use_consumable3', 'v_mining_use_permanent_modifier', 'v_toggle_mining_laser_fire', 'v_toggle_mining_laser_type', 'v_increase_mining_throttle', 'v_decrease_mining_throttle'],
  spaceship_salvage: ['v_salvage_toggle_gimbal_mode', 'v_salvage_reset_gimbal', 'v_salvage_decrease_beam_spacing', 'v_salvage_increase_beam_spacing', 'v_salvage_toggle_beam_spacing_axis', 'tractor_beam_vehicle_decrease_distance', 'tractor_beam_vehicle_increase_distance', 'v_salvage_focus_all_heads', 'v_salvage_focus_left', 'v_salvage_focus_right', 'v_salvage_focus_fracture', 'v_salvage_toggle_fire_left', 'v_salvage_toggle_fire_fracture', 'v_salvage_toggle_fire_disintegrate', 'v_salvage_toggle_fire_right'],
  default: ['focus_on_chat_textinput', 'cycle_chat_lobby', 'toggle_contact'],
  ui_notification: ['ui_notification_ignore'],
};
export const tractorLabel = 'Increase tractor beam distance for the expedition cargo';
export const extraHoldId = 'player_choice.pc_pit_miningmode_actions';
export const extraActions: BoundAction[] = Object.entries(groups).flatMap(([map, names]) => names.map(name => ({
  id: `${map}.${name}`, map, name,
  label: name === 'tractor_beam_vehicle_increase_distance' ? tractorLabel : name.replace(/^v_/, '').replaceAll('_', ' '),
  description: null, keys: ['k'], keyLabels: ['K'], sendable: true,
  mode: `${map}.${name}` === extraHoldId ? 'hold' : 'tap',
  plan: { holdMs: 50, taps: 1, momentary: true }, custom: false,
})));
export const extraFixture = (page: Page) => controlsFixture(page, extraActions);
