import { readFileSync } from 'node:fs';
import { test, expect } from './fixtures';

/* A deck tile's art used to sit on its back face, under the hexagram, so the
   browser's lazy loading fetched it anyway: 37 plates, 1.8 MB, to show none
   (measured on the live deck 2026-10-21). The deck asks for a card's art only
   once that card is tapped. */
test('the deck downloads no card art until a card is tapped', async ({ page }) => {
  const artRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/media/image/')) artRequests.push(request.url());
  });

  await page.goto('/universal-language');
  const tile = page.getByRole('button', { name: /^Card 22: Treasure of the Way/ });
  await expect(tile).toBeVisible();
  await page.waitForTimeout(1500);
  expect(artRequests).toEqual([]);

  await tile.click();
  await expect.poll(() => artRequests.some((url) => url.includes('/media/image/22_'))).toBe(true);
  expect(artRequests.filter((url) => !url.includes('/media/image/22_'))).toEqual([]);
});

/* Every unopened tile used to breathe on its hidden back, sixty-four loops at
   once. A phone was fully busy on the front page and scrolled in jerks. */
test('a deck at rest runs no looping animation', async ({ page }) => {
  await page.goto('/universal-language');
  await expect(page.getByRole('button', { name: /^Card 22: Treasure of the Way/ })).toBeVisible();
  const loops = await page.evaluate(() => document.getAnimations()
    .filter((animation) => animation.effect?.getTiming().iterations === Infinity && animation.effect instanceof KeyframeEffect && animation.effect.target?.closest('[data-oe="ichgrid"]'))
    .length);
  expect(loops).toBe(0);
});

/* One tap opens a card (Adrian, 2026-12-11: two taps on a phone was one too
   many). On the way the tile lifts to the middle of the screen and turns to
   its art. The art only starts downloading on the tap, so until it lands the
   lifted card shows its own hexagram, colours swapped, breathing; the art
   then fades in over it, and the card's entrance follows. */
test('one tap lifts the card, turns it to its art and opens the reading', async ({ page }, testInfo) => {
  const plate = readFileSync(new URL('../public/android-chrome-512x512.png', import.meta.url));
  let release!: () => void;
  const arrived = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/\/media\/image\/22_/, async (route) => {
    await arrived;
    await route.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: plate });
  });

  await page.goto('/universal-language');
  const tile = page.getByRole('button', { name: /^Card 22: Treasure of the Way/ });
  await tile.scrollIntoViewIfNeeded();
  await tile.click();

  const lifted = page.locator('.oe-reveal');
  await expect(lifted).toHaveCount(1);
  await page.waitForTimeout(500);
  expect(await lifted.locator('.oe-reveal-back').evaluate((el) => getComputedStyle(el, '::before').animationName)).toBe('oe-art-wait');
  await page.screenshot({ path: testInfo.outputPath('1-waiting.png') });

  release();
  await expect(lifted.locator('img')).toHaveClass(/is-in/);
  await page.screenshot({ path: testInfo.outputPath('2-art.png') });

  await expect(page).toHaveURL(/\/universal-language\/22$/);
  await expect(page.locator('.oracle-entrance-portal')).toBeVisible();
  // The lifted card fades over the entrance and is gone.
  await expect(lifted).toHaveCount(0);
});

/* Someone who asks for less motion goes straight to the card. */
test('with reduced motion a tap opens the card at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/universal-language');
  await page.getByRole('button', { name: /^Card 22: Treasure of the Way/ }).click();
  await expect(page).toHaveURL(/\/universal-language\/22$/);
  await expect(page.locator('.oe-reveal')).toHaveCount(0);
});

/* An unopened tile's art slot held 'data:,', which is no image at all. iOS
   Safari draws that as a broken image, a blue question mark. The slot now
   holds a real transparent image, and a plate that fails to arrive never
   stops the card from opening. */
test('a tile never holds a broken image, and a missing plate still opens the card', async ({ page }) => {
  await page.route(/\/media\/image\/22_/, (route) => route.fulfill({ status: 404, body: '' }));
  await page.goto('/universal-language');
  const tile = page.getByRole('button', { name: /^Card 22: Treasure of the Way/ });
  const art = tile.locator('img');
  await expect(art).toHaveCount(1);
  expect(await art.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);

  await tile.click();
  await expect(page.locator('.oe-reveal img')).not.toHaveClass(/is-in/);
  await expect(page).toHaveURL(/\/universal-language\/22$/);
});
