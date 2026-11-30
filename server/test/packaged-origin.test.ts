import assert from 'node:assert/strict';
import { test } from 'node:test';
import { packagedAsset, isApplicationPage } from '../../desktop/app-origin.ts';

test('only packaged pages can call the application; asset paths cannot escape the package', () => {
  assert.equal(isApplicationPage('commandglass://app/index.html#controls'), true);
  assert.equal(isApplicationPage('commandglass://app/desktop.html'), true);
  assert.equal(packagedAsset('commandglass://app/assets/font.woff2'), 'assets/font.woff2');
  for (const url of ['https://app/index.html', 'commandglass://app.evil/index.html',
    'commandglass://user@app/index.html', 'commandglass://app:12/desktop.html',
    'commandglass://app/%2e%2e%5cprivate.png', 'commandglass://app/C:/private.png',
    'commandglass://app/icons/CON.png', 'commandglass://app/propuestas/mandos.html']) {
    assert.equal(isApplicationPage(url), false);
    assert.equal(packagedAsset(url), null);
  }
  assert.equal(isApplicationPage('commandglass://app/assets/font.woff2'), false);
});
