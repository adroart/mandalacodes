import { test, expect } from './fixtures';

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:2222';

/* The Atlas has two views of one record: the globe, and the map carved in
   wood. The wooden map must show the same places, thread only the pieces a
   keeper has taken home, and stay one tap from the globe. */
const state = {
  ok: true,
  state: {
    generatedAt: '2026-12-02T00:00:00.000Z',
    schemaVersion: 2,
    cities: [
      { id: 'lisbon-pt', city: 'Lisbon', country: 'Portugal', countryCode: 'PT', lat: 38.7223, lng: -9.1393 },
    ],
    pieces: [
      { pieceId: 'UL-122', editionNumber: 1, series: 'Universal Language', cityId: 'lisbon-pt', status: 'placed', pieceType: 'mandala', claimOrdinal: 1, kind: 'sixty-four' },
      { pieceId: 'UL-162', editionNumber: 1, series: 'Universal Language', cityId: 'bali-id', status: 'unawakened', atStudio: true, pieceType: 'mandala', kind: 'sixty-four' },
      { pieceId: 'UL-163', editionNumber: 1, series: 'Universal Language', cityId: 'bali-id', status: 'unawakened', atStudio: true, pieceType: 'mandala', kind: 'sixty-four' },
    ],
  },
};

test('the wooden map shows the studio, threads a placed piece, and returns to the globe', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => localStorage.setItem('atlas-overture-v1', '1'));
  await page.route('**/api/atlas', (route) => route.fulfill({
    status: 200, contentType: 'application/json', body: JSON.stringify(state),
  }));

  const map = page.getByTestId('atlas-wood-map');
  await page.goto(`${BASE}/atlas?view=wood`, { waitUntil: 'networkidle' });
  // Space releases the opening words; if they are already gone it scrolls, so come back up.
  await page.keyboard.press('Space');
  await expect(map).toBeVisible();
  await expect.poll(() => page.evaluate(() => { window.scrollTo(0, 0); return window.scrollY; })).toBe(0);

  // No label says where the unclaimed pieces are: they are simply their own colour of light.
  const studio = map.getByRole('button', { name: /^Bali.*2 pieces$/ });
  await expect(studio).toBeVisible();
  // One thread: the placed piece. The two at the studio have none.
  await expect(map.locator('[data-thread]')).toHaveCount(1);
  await expect(map.locator('[data-pin]')).toHaveCount(2);
  // Every piece is its own light: two waiting in Bali, one lit in Lisbon.
  await expect(studio.locator('[data-tone="waiting"]')).toHaveCount(2);
  await expect(map.locator('[data-tone="lit"]')).toHaveCount(1);
  await expect(map.locator('text')).toHaveCount(0);

  // The map never pushes the page sideways, on any screen.
  const overflowing = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  expect(overflowing).toBe(false);
  await page.screenshot({ path: testInfo.outputPath('wood-map.png'), scale: 'css' });

  // One tap to the globe and one tap back; the choice rides in the address.
  await page.getByRole('button', { name: 'globe', exact: true }).click();
  await expect(map).toHaveCount(0);
  expect(page.url()).not.toContain('view=wood');
  await page.getByRole('button', { name: 'wooden map', exact: true }).click();
  await expect(map).toBeVisible();
  expect(page.url()).toContain('view=wood');

  // Zoom: closer with the button, the panel grows and stays inside the stage; back out to rest.
  const zoomOut = page.getByRole('button', { name: 'Zoom out' });
  await expect(zoomOut).toBeDisabled();
  const widthAtRest = await map.locator('svg').evaluate((el) => el.getBoundingClientRect().width);
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(map).toHaveAttribute('data-zoom', '1.60');
  const widthClose = await map.locator('svg').evaluate((el) => el.getBoundingClientRect().width);
  expect(widthClose).toBeGreaterThan(widthAtRest * 1.5);
  // The middle of the view stays the middle: the panel scrolls as it grows.
  expect(await map.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2)).toBe(false);
  await zoomOut.click();
  await expect(map).toHaveAttribute('data-zoom', '1.00');

  // A pin opens the same reading the globe's light opens, by keyboard too.
  await studio.focus();
  await page.keyboard.press('Enter');
  await expect(studio).toHaveAttribute('aria-pressed', 'true');
});
