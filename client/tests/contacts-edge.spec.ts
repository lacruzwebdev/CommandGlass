import { expect, test } from '@playwright/test';
import { contactsFixture, longName } from './contacts-fixture';

test.use({ viewport: { width: 2560, height: 720 }, hasTouch: true });

for (const viewport of [{ width: 1280, height: 800 }, { width: 1707, height: 1100 }, { width: 800, height: 1100 }]) {
  test(`contact details retain traditional sizing without horizontal scrolling at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await contactsFixture(page);
    await page.goto(`/#contactos/${longName}`);
    const detail = page.getByRole('region', { name: 'Contact details' });
    await expect(detail.getByRole('textbox', { name: 'Your note' })).toBeVisible();
    await expect(detail.getByText('shared sessions', { exact: true })).toHaveCSS('font-size', '11px');
    const horizontalOverflows = await detail.evaluate(el => [el, ...el.querySelectorAll('*')]
      .filter(node => ['auto', 'scroll'].includes(getComputedStyle(node).overflowX) && node.scrollWidth > node.clientWidth + 1)
      .map(node => node.getAttribute('aria-label') || node.tagName));
    expect(horizontalOverflows).toEqual([]);
    await detail.getByText(`History with ${longName}`, { exact: true }).scrollIntoViewIfNeeded();
    await expect(detail.getByText(`History with ${longName}`, { exact: true })).toBeInViewport();
  });
}

test('panoramic contact context stays visible while records and notes grow', async ({ page }) => {
  await contactsFixture(page);
  await page.goto('/#contactos');
  const list = page.getByRole('region', { name: 'Contact list', exact: true });
  await list.getByRole('button', { name: new RegExp(longName) }).tap();
  const detail = page.getByRole('region', { name: 'Contact details' });
  await expect(detail.getByText(longName, { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(detail.getByText('shared sessions', { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(detail.getByText('Shared ships', { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(detail.getByText(`History with ${longName}`, { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(detail.getByText('Shared expedition encounter 1', { exact: true })).toHaveCSS('font-size', '20px');
  expect(await list.getByText(longName, { exact: true }).evaluate(el => getComputedStyle(el).whiteSpace)).not.toBe('nowrap');
  const search = page.getByRole('searchbox', { name: 'Search contacts' });
  const position = await search.boundingBox();
  await list.getByRole('button', { name: /Show more/ }).click();
  await list.getByRole('button', { name: /Expedition pilot 159/ }).scrollIntoViewIfNeeded();
  expect(await search.boundingBox()).toEqual(position);
  await expect(search).toBeInViewport({ ratio: 1 });
  await expect(detail.getByText('shared sessions', { exact: true })).toBeInViewport({ ratio: 1 });
  await search.fill('nonexistent');
  await expect(list.getByText(/Nobody matches/)).toBeVisible();
  await search.fill(longName);
  await list.getByRole('button', { name: new RegExp(longName) }).tap();
  await detail.getByRole('button', { name: 'Ally', exact: true }).tap();
  await expect(detail.getByText('Saved', { exact: true })).toBeVisible();
  await detail.getByRole('textbox', { name: 'Your note' }).fill('Return to the remote research station');
  await detail.getByRole('button', { name: 'Neutral', exact: true }).tap();
  await expect(detail.getByText('Saved', { exact: true })).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Neutral', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await detail.getByRole('button', { name: 'Load more', exact: true }).click();
  await expect(detail.getByText('Oldest expedition encounter')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Your note' })).toHaveValue('Return to the remote research station');
});

test('failed list, details, history and edits offer visible recovery without losing input', async ({ page }) => {
  await contactsFixture(page);
  await page.route('**/api/contacts', route => route.fulfill({ status: 503, json: {} }));
  await page.goto('/#contactos');
  await expect(page.getByRole('alert')).toContainText('Could not load contacts');
  await page.unroute('**/api/contacts');
  await page.getByRole('button', { name: 'Retry', exact: true }).tap();
  await page.route(`**/api/contacts/${longName}`, route => route.fulfill({ status: 503, json: {} }));
  await page.getByRole('button', { name: new RegExp(longName) }).tap();
  await expect(page.getByRole('alert')).toContainText('Could not load details');
  await page.unroute(`**/api/contacts/${longName}`);
  await page.getByRole('button', { name: 'Retry', exact: true }).tap();
  await expect(page.getByRole('textbox', { name: 'Your note' })).toBeVisible();
  await page.route('**/api/events?**', route => route.fulfill({ status: 503, json: {} }));
  await page.getByRole('button', { name: 'Load more', exact: true }).click();
  const history = page.getByRole('region', { name: 'Contact history', exact: true });
  await expect(history.getByRole('alert')).toContainText('Could not load history');
  await expect(history.getByText('Shared expedition encounter 1', { exact: true })).toBeAttached();
  await page.route('**/api/events?**', route => route.fulfill({ json: [] }));
  await history.getByRole('button', { name: 'Retry' }).click();
  await expect(history.getByRole('alert')).toHaveCount(0);
  await page.route('**/note', route => route.fulfill({ status: 503, json: {} }));
  const note = page.getByRole('textbox', { name: 'Your note' });
  await note.fill('Keep this unsaved rescue plan');
  await page.getByRole('button', { name: 'Hostile', exact: true }).tap();
  await expect(page.getByText(/Couldn't save/)).toBeVisible();
  await expect(note).toHaveValue('Keep this unsaved rescue plan');
  await page.unroute('**/note');
  await page.getByRole('button', { name: 'Retry', exact: true }).tap();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
});

test('loading, empty session, missing contact and saving states remain readable', async ({ page }) => {
  await contactsFixture(page);
  let release!: () => void;
  const waiting = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/contacts', async route => { await waiting; await route.fulfill({ json: [] }); });
  await page.goto('/#contactos');
  await expect(page.getByText('Loading contacts…')).toBeVisible();
  await expect(page.getByText('Loading contacts…')).toHaveCSS('font-size', '20px');
  release();
  await expect(page.getByText(/Nobody matches/)).toBeVisible();
  await page.getByRole('button', { name: /This session/ }).tap();
  await expect(page.getByText(/You haven't run into anyone/)).toBeVisible();
  await page.goto('/#contactos/UnknownPilot');
  await expect(page.getByText(/No records for UnknownPilot/)).toBeVisible();
  await page.unroute('**/api/contacts');
  let releaseDetail!: () => void;
  const detailWait = new Promise<void>(resolve => { releaseDetail = resolve; });
  await page.route(`**/api/contacts/${longName}`, async route => { await detailWait; await route.fallback(); });
  await page.goto(`/#contactos/${longName}`);
  await expect(page.getByText('Loading details…')).toBeVisible();
  releaseDetail();
  await expect(page.getByRole('textbox', { name: 'Your note' })).toBeVisible();
  let releaseSave!: () => void;
  const saveWait = new Promise<void>(resolve => { releaseSave = resolve; });
  await page.route('**/note', async route => { await saveWait; await route.fallback(); });
  await page.getByRole('button', { name: 'Ally', exact: true }).tap();
  await expect(page.getByText('Saving…')).toBeVisible();
  releaseSave();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
});

test('touch filters, themes, language and independent detail regions preserve context', async ({ page }, info) => {
  await contactsFixture(page);
  await page.goto('/#contactos');
  await page.getByRole('combobox', { name: 'Manufacturer theme' }).selectOption('RSI');
  const list = page.getByRole('region', { name: 'Contact list', exact: true });
  await list.getByRole('button', { name: /Encounters/ }).tap();
  await expect(list.getByText(/Nobody matches/)).toBeVisible();
  await list.getByRole('button', { name: /^All/ }).tap();
  await page.getByRole('combobox', { name: 'Sort', exact: true }).selectOption('sessions');
  await list.getByRole('button', { name: new RegExp(longName) }).tap();
  const note = page.getByRole('textbox', { name: 'Your note' });
  await note.focus();
  await expect(note).toHaveCSS('outline-style', 'solid');
  const identity = page.getByText(longName, { exact: true }).last();
  const identityBox = await identity.boundingBox();
  const ships = page.getByRole('region', { name: 'Shared ships', exact: true });
  await ships.focus();
  await page.keyboard.press('End');
  await expect(ships.getByText("Remote exploration team's Carrack Expedition 24", { exact: true })).toBeInViewport();
  const sessions = page.getByRole('region', { name: 'Shared sessions', exact: true });
  await sessions.focus();
  await page.keyboard.press('End');
  await expect(sessions.getByText('Session 25', { exact: true })).toBeInViewport();
  expect(await identity.boundingBox()).toEqual(identityBox);
  await expect(page.getByText('shared sessions', { exact: true })).toBeInViewport({ ratio: 1 });
  for (const control of await list.locator('input, select, .chip').all()) {
    const box = await control.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(48);
    expect(box!.width).toBeGreaterThanOrEqual(48);
  }
  await expect(list.getByText(/37 sessions/).first()).toHaveCSS('font-size', '18px');
  await page.getByRole('button', { name: 'ES', exact: true }).tap();
  await expect(page.getByRole('textbox', { name: 'Tu nota' })).toBeVisible();
  await page.getByRole('navigation').getByRole('button', { name: /Ahora/ }).tap();
  await page.getByRole('navigation').getByRole('button', { name: /Contactos/ }).tap();
  await expect(page.getByRole('searchbox', { name: 'Buscar contactos' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Tema de fabricante' })).toHaveValue('RSI');
  await page.getByRole('combobox', { name: 'Tema de fabricante' }).selectOption('Anvil');
  await page.getByRole('button', { name: new RegExp(longName) }).tap();
  await expect(page.getByRole('textbox', { name: 'Tu nota' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  await page.screenshot({ path: info.outputPath('contacts-es-anvil.png') });
});
