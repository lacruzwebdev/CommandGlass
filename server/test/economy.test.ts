import assert from 'node:assert/strict';
import { test } from 'node:test';
import { purchaseKind, shopName } from '../src/store/economy.ts';
import { setLang } from '../src/i18n.ts';

// Los textos esperados están en español, sea cual sea el idioma del PC que pasa las pruebas.
setLang('es');

test('nombres de tienda y tipos de compra', () => {
  assert.equal(shopName('SCShop_ConscientiousObjects_Levski-001'), 'Conscientious Objects · Levski');
  assert.equal(shopName('SCShop_S_Levski_NyxNax'), 'Levski · Nyx Nax');
  assert.equal(purchaseKind('crlf_consumable_healing_01'), 'Medicina');
  assert.equal(purchaseKind('hdgw_rifle_ballistic_01_mag'), 'Munición');
  assert.equal(purchaseKind('Drink_mug_star_kitten_1_a'), 'Comida y bebida');
  assert.equal(purchaseKind('klwe_lmg_energy_01'), 'Armas');
  assert.equal(purchaseKind('COOL_JUST_S02_Snowpack_SCItem'), 'Componentes de nave');
});
