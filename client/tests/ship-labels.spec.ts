import { expect, test } from '@playwright/test';
import { mockMfd } from './fixtures/mfd';

// Ship's custom faces use approved short labels, not the catalogue's verbose names.
const actions = [
  ['spaceship_power.v_engineering_assignment_reset', 'Reset allocation', 'Restablecer reparto'],
  ['spaceship_power.v_power_toggle', 'Main power', 'Alimentación general'],
  ['spaceship_general.v_flightready', 'Flight Ready', 'Flight Ready'],
  ['spaceship_movement.v_toggle_landing_system', 'Landing gear, No reading', 'Tren, Sin lectura'],
  ['spaceship_movement.v_atc_request', 'ATC', 'ATC'],
  ['spaceship_movement.v_vtol_toggle', 'VTOL, No reading', 'VTOL, Sin lectura'],
  ['spaceship_general.v_toggle_all_portlocks', 'Port locks, No reading', 'Bloqueo de puertos, Sin lectura'],
  ['spaceship_movement.v_ifcs_speed_limiter_toggle', 'Limiter, No reading', 'Limitador, Sin lectura'],
  ['spaceship_movement.v_ifcs_gravity_compensation_toggle', 'Gravity, No reading', 'Gravedad, Sin lectura'],
  ['spaceship_movement.v_ifcs_toggle_gforce_safety', 'G-safe, No reading', 'G-safe, Sin lectura'],
  ['spaceship_movement.v_ifcs_toggle_esp', 'ESP, No reading', 'ESP, Sin lectura'],
  ['spaceship_movement.v_ifcs_proximity_assist_toggle', 'Proximity, No reading', 'Proximidad, Sin lectura'],
  ['lights_controller.v_lights', 'Headlights · No reading', 'Faros · Sin lectura'],
  ['seat_general.v_light_amplification_toggle', 'Light amplification · No reading', 'Amplificación de luz · Sin lectura'],
] as const;

for (const lang of ['en', 'es'] as const) {
  test(`Ship custom labels preserve localized binding reasons: ${lang}`, async ({ page }) => {
    const state = { requests: [], telemetry: { link: 'off', blocks: {}, vehicle: null } };
    await mockMfd(page, state);
    await page.route('**/api/settings', route => route.fulfill({ json: { lang, theme: 'RSI' } }));
    await page.route('**/api/stream', route => route.fulfill({ contentType: 'text/event-stream',
      body: `event: settings\ndata: ${JSON.stringify({ lang, theme: 'RSI' })}\n\n` }));
    let present = true;
    await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions:
      present ? actions.map(([id]) => ({ id, label: 'A deliberately long catalogue name for a custom control',
        keys: null, sendable: false, mode: 'tap', plan: { holdMs: 50 } })) : [],
    }] } } }));
    await page.goto('/#mandos');
    for (const availability of ['unbound', 'missing']) {
      const seen = new Set<string>();
      const badge = lang === 'en' ? availability === 'unbound' ? 'Unbound' : 'Unavailable'
        : availability === 'unbound' ? 'Sin tecla' : 'No disponible';
      const tabs = page.getByRole('tablist', { name: lang === 'en' ? 'Flight controls' : 'Controles de vuelo' }).getByRole('tab');
      await expect(tabs.first()).toBeVisible();
      await expect(page.getByRole('button', { name: `${lang === 'en' ? 'Main power' : 'Alimentación general'}, ${badge}`, exact: true })).toBeVisible();
      for (const tab of await tabs.all()) {
        await tab.click();
        for (const [id, en, es] of actions) {
          const button = page.getByRole('button', { name: `${lang === 'en' ? en : es}, ${badge}`, exact: true });
          if (!(await button.count())) continue;
          await expect(button).toBeDisabled();
          await expect(button.getByText(badge, { exact: true })).toBeVisible();
          seen.add(id);
        }
      }
      expect([...seen].sort()).toEqual(actions.map(([id]) => id).sort());
      await page.getByRole('button', { name: `${lang === 'en' ? 'Main power' : 'Alimentación general'}, ${badge}`, exact: true }).dispatchEvent('click');
      await expect(page.getByRole('alert', { name: lang === 'en' ? 'Notice' : 'Aviso' })).not.toBeEmpty();
      expect(state.requests).toEqual([]);
      present = false;
      if (availability === 'unbound') await page.reload();
    }
  });
}
