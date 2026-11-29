import { expect, type Page } from '@playwright/test';

/** Measure rendered touch targets and text, including glyph extents, not just CSS boxes. */
export async function checkShipGeometry(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  const problems = await page.locator('.ship-console').evaluate(console => {
    const errors: string[] = [];
    const inside = (r: DOMRect, b: DOMRect) => r.left >= b.left - 1 && r.right <= b.right + 1
      && r.top >= b.top - 1 && r.bottom <= b.bottom + 1;
    const columns = [...console.querySelectorAll('.ship-column')];
    let right = 0;
    for (const column of columns) {
      const bounds = column.getBoundingClientRect();
      const name = column.getAttribute('aria-label');
      if (bounds.left < right - 1 || bounds.bottom > innerHeight + 1) errors.push(`${name}: column bounds`);
      right = bounds.right;
      for (const control of column.querySelectorAll('button')) {
        const r = control.getBoundingClientRect();
        const tab = control.getAttribute('role') === 'tab';
        if (r.width < 48 || r.height < (tab ? 24 : 48) - .1) errors.push(`${name}: small target ${control.getAttribute('aria-label') || control.textContent}: ${r.width}×${r.height}`);
        if (!inside(r, bounds)) errors.push(`${name}: control outside column ${control.textContent}`);
      }
      for (const el of column.querySelectorAll('.mpad-label,.mpad-badge,.cg-flight-key strong,.startup-face strong,.observation-stale,.tl-ins > .k,.tl-ins > .v,.tl-ins > .tl-note,.tl-speed,.tl-vs,.tl-heading > .k,.tl-class,.tl-light .code')) {
        const r = el.getBoundingClientRect();
        if (r.width <= 1 || r.height === 0) continue;
        const style = getComputedStyle(el);
        if (parseFloat(style.fontSize) < 18) errors.push(`${name}: small text ${el.textContent}`);
        if (!inside(r, bounds)) errors.push(`${name}: text outside column ${el.textContent}`);
        // Fonts can extend beyond their line box without being clipped (overflow: visible).
        if (el.scrollWidth > el.clientWidth + 1
          || (style.overflowY !== 'visible' && el.scrollHeight > el.clientHeight + 1)) errors.push(`${name}: clipped text ${el.textContent}`);
        const range = document.createRange();
        range.selectNodeContents(el);
        const glyphs = range.getBoundingClientRect();
        const button = el.closest('button');
        if (button && !inside(glyphs, button.getBoundingClientRect())) {
          const b = button.getBoundingClientRect();
          errors.push(`${name}: text outside button ${button.getAttribute('aria-label')}: ${el.textContent}; overflow L/R/T/B ${[b.left-glyphs.left,glyphs.right-b.right,b.top-glyphs.top,glyphs.bottom-b.bottom].map(n=>n.toFixed(1))}`);
        }
      }
    }
    const hero = console.querySelector('.tl-hero')!;
    const h = hero.getBoundingClientRect();
    const heading = hero.querySelector('.tl-heading')!.getBoundingClientRect();
    if (Math.abs(heading.x + heading.width / 2 - h.x - h.width / 2) > 1) errors.push('Heading not centered');
    const speed = hero.querySelector('.tl-speed')!.getBoundingClientRect();
    const vertical = hero.querySelector('.tl-vs')!.getBoundingClientRect();
    if (speed.right > heading.left + 1 || heading.right > vertical.left + 1) errors.push('Speed/Heading/Vertical overlap');
    if (document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight) errors.push('Global scroll');
    return errors;
  });
  expect(problems).toEqual([]);
  const navigation = page.locator('.app > .rail').getByRole('button');
  await expect(navigation).toHaveCount(10);
  for (const button of await navigation.all()) await expect(button).toBeInViewport({ ratio: 1 });
}
