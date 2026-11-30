import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../src/store/db.ts';
import { setSetting } from '../src/store/economy.ts';
import { createPreferences } from '../src/adapters/preferences.ts';
import { getLang } from '../src/i18n.ts';

test('preferences preserve legacy storage, patch choices and restore application language', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cg-preferences-'));
  let store = new Store(join(dir, 'db'));
  try {
    setSetting(store, 'theme', 'Anvil');
    setSetting(store, 'lang', 'es');
    let changes = 0;
    const preferences = createPreferences(store, () => { changes++; });
    assert.deepEqual(preferences.read(), { lang: 'es', theme: 'Anvil' });
    preferences.update({ theme: 'Auto' });
    assert.deepEqual(preferences.read(), { lang: 'es', theme: 'Auto' });
    preferences.update({ lang: 'en' });
    assert.equal(getLang(), 'en');
    assert.equal(changes, 2);
    assert.throws(() => preferences.update({ theme: 'invalid' } as never));
    store.close();
    store = new Store(join(dir, 'db'));
    assert.deepEqual(createPreferences(store, () => {}).read(), { lang: 'en', theme: 'Auto' });
  } finally { store.close(); rmSync(dir, { recursive: true, force: true }); }
});
