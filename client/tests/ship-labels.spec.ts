import { expect, test } from '@playwright/test';
import { mockMfd } from './fixtures/mfd';

// Representative localized catalogue responses, including long game action names.
const actions = [
  ['spaceship_power.v_engineering_assignment_reset', 'Reset Power Distribution', 'Restablecer distribución de energía'],
  ['spaceship_power.v_power_toggle', 'Toggle Power', 'Alternar alimentación general'],
  ['spaceship_power.v_power_toggle_thrusters', 'Toggle Thruster Power', 'Alternar alimentación de propulsores'],
  ['spaceship_general.v_flightready', 'Flight Ready', 'Preparar nave para el vuelo'],
  ['spaceship_movement.v_toggle_landing_system', 'Landing Gear', 'Tren de aterrizaje'],
  ['spaceship_movement.v_autoland', 'Automatic Landing', 'Aterrizaje automático'],
  ['spaceship_movement.v_atc_request', 'Request Landing / Takeoff Permission', 'Solicitar permiso de aterrizaje / despegue'],
  ['spaceship_movement.v_vtol_toggle', 'Toggle VTOL', 'Alternar modo VTOL'],
  ['spaceship_general.v_toggle_all_portlocks', 'Toggle All Port Locks', 'Alternar bloqueo de todos los puertos'],
  ['spaceship_movement.v_ifcs_vector_decoupling_toggle', 'Toggle Coupled / Decoupled Mode', 'Alternar modo acoplado / desacoplado'],
  ['spaceship_movement.v_ifcs_throttle_swap_mode', 'Toggle Throttle Mode', 'Alternar modo de acelerador'],
  ['spaceship_movement.v_ifcs_speed_limiter_toggle', 'Toggle Speed Limiter', 'Alternar limitador de velocidad'],
  ['spaceship_movement.v_ifcs_gravity_compensation_toggle', 'Toggle Gravity Compensation', 'Alternar compensación de gravedad'],
  ['spaceship_movement.v_ifcs_toggle_gforce_safety', 'Toggle G-Force Safety', 'Alternar protección de fuerzas G'],
  ['spaceship_movement.v_ifcs_toggle_esp', 'Toggle Enhanced Stick Precision', 'Alternar precisión mejorada de la palanca'],
  ['spaceship_movement.v_ifcs_proximity_assist_toggle', 'Toggle Proximity Assist', 'Alternar asistencia de proximidad'],
  ['vehicle_mfd.v_mfd_interact_cycle_backwards_short', 'Cycle Multifunction Display Backwards', 'Recorrer pantallas multifunción hacia atrás'],
  ['vehicle_mfd.v_mfd_interact_cycle_forwards_short', 'Cycle Multifunction Display Forwards', 'Recorrer pantallas multifunción hacia delante'],
  ['spaceship_hud.mobiglas', 'Open mobiGlas', 'Abrir mobiGlas'],
  ['spaceship_hud.v_starmap', 'Open Starmap', 'Abrir mapa estelar'],
  ['player.thirdperson', 'Toggle Third Person View', 'Alternar vista en tercera persona'],
  ['spaceship_radar.v_invoke_ping', 'Activate Radar Ping', 'Activar pulso de radar'],
  ['seat_general.v_toggle_scan_mode', 'Toggle Scanning Mode', 'Alternar modo de escaneo'],
  ['lights_controller.v_lights', 'Toggle Exterior Lights', 'Alternar luces exteriores'],
  ['seat_general.v_light_amplification_toggle', 'Toggle Light Amplification', 'Alternar amplificación de luz'],
  ['player_input_optical_tracking.headtrack_enabled', 'Enable Head Tracking', 'Activar seguimiento de la cabeza'],
] as const;

for (const lang of ['en', 'es'] as const) {
  for (const theme of ['RSI', 'Anvil', 'Grey', 'Drake']) {
    test(`Ship retains catalogue labels and fits long names: ${lang}/${theme}`, async ({ page }, info) => {
      await mockMfd(page, { requests: [], telemetry: { link: 'off', blocks: {}, vehicle: null } });
      await page.route('**/api/settings', route => route.fulfill({ json: { lang, theme } }));
      await page.route('**/api/stream', route => route.fulfill({ contentType: 'text/event-stream',
        body: `event: settings\ndata: ${JSON.stringify({ lang, theme })}\n\n` }));
      let present = true;
      await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions:
        present ? actions.map(([id, en, es]) => ({ id, label: `${lang === 'en' ? en : es} (${lang === 'en' ? 'toggle' : 'alternar'})`,
          keys: null, sendable: false, mode: 'tap', plan: { holdMs: 50 } })) : [],
      }] } } }));
      await page.goto('/#mandos');
      await page.evaluate(() => document.fonts.ready);
      const seen = new Set<string>();
      const check = async () => {
        for (const column of await page.locator('.ship-column').all()) {
          const bounds = (await column.boundingBox())!;
          for (const button of await column.locator('button').all()) {
            const box = (await button.boundingBox())!;
            expect(box.width).toBeGreaterThanOrEqual(48);
            expect(box.height).toBeGreaterThanOrEqual(48);
            expect(box.y + box.height, await button.getAttribute('aria-label') ?? await button.innerText()).toBeLessThanOrEqual(bounds.y + bounds.height);
            for (const label of await button.locator('.mpad-label, .mpad-badge').all()) {
              const m = await label.evaluate(el => {
                const r = el.getBoundingClientRect();
                const range = document.createRange();
                range.selectNodeContents(el);
                const text = range.getBoundingClientRect();
                return { width: r.width, size: parseFloat(getComputedStyle(el).fontSize),
                  left: text.left, right: text.right, top: text.top, bottom: text.bottom,
                  scroll: el.scrollWidth, client: el.clientWidth };
              });
              if (m.width <= 1) continue; // Deliberately icon-only controls retain accessible names.
              expect(m.size).toBeGreaterThanOrEqual(await label.getAttribute('class') === 'mpad-label' ? 20 : 18);
              expect(m.size).toBeLessThanOrEqual(24);
              expect(m.scroll).toBeLessThanOrEqual(m.client + 1);
              expect(m.left).toBeGreaterThanOrEqual(box.x);
              expect(m.right).toBeLessThanOrEqual(box.x + box.width);
              expect(m.top).toBeGreaterThanOrEqual(box.y);
              expect(m.bottom).toBeLessThanOrEqual(box.y + box.height);
            }
          }
        }
        for (const [, en, es] of actions) {
          const name = lang === 'en' ? en : es;
          const button = page.getByRole('button', { name: `${name}, ${lang === 'en' ? 'Unbound' : 'Sin tecla'}`, exact: true });
          if (await button.count()) {
            await expect(button.locator('.mpad-label')).toHaveText(name);
            seen.add(name);
          }
        }
      };
      await check();
      for (const tab of await page.locator('.ship-flight-tabs, .ship-systems-tabs').getByRole('tab').all()) {
        await tab.click();
        await check();
      }
      expect([...seen].sort()).toEqual(actions.map(([, en, es]) => lang === 'en' ? en : es).sort());
      await page.screenshot({ path: info.outputPath(`catalogue-${lang}-${theme}.png`) });
      present = false;
      await page.reload();
      for (const name of lang === 'en' ? ['Landing gear', 'Reset allocation', 'Previous game MFD']
        : ['Tren', 'Restablecer reparto', 'MFD juego anterior']) {
        await expect(page.getByRole('button', { name: `${name}, ${lang === 'en' ? 'Unavailable' : 'No disponible'}`, exact: true })).toBeDisabled();
      }
    });
  }
}
