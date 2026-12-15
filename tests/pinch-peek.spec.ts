import { readFileSync } from 'node:fs';
import { test, expect } from './fixtures';

/* Two fingers on a picture lift a copy that follows the pinch, and letting go
   puts it back (Adrian, 2026-12-12). Touch points are sent through the
   Chromium protocol, so this runs on Chromium projects only. */
test('pinching the card art zooms it and letting go returns it', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'multi-touch is sent through the Chromium protocol');
  const plate = readFileSync(new URL('../public/android-chrome-512x512.png', import.meta.url));
  await page.route(/\/media\/image\//, (route) => route.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: plate }));
  await page.goto('/universal-language/11');
  await expect.poll(() => page.evaluate(() => [...document.images].some((i) => i.complete && i.naturalWidth > 0 && i.getBoundingClientRect().width > 160))).toBe(true);
  const box = await page.evaluate(() => {
    const img = [...document.images].find((i) => i.complete && i.naturalWidth > 0 && i.getBoundingClientRect().width > 160)!;
    img.scrollIntoView({ block: 'center' });
    const r = img.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  const cdp = await page.context().newCDPSession(page);
  const points = (d: number) => [{ x: box.x - d, y: box.y, id: 1 }, { x: box.x + d, y: box.y, id: 2 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(30) });
  for (let d = 40; d <= 120; d += 20) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(d) });
  const copy = page.locator('.pinch-peek > img');
  await expect(copy).toHaveCount(1);
  expect(await copy.evaluate((el) => el.style.transform)).toContain('scale(4)');
  // The page itself has not zoomed or scrolled sideways.
  expect(await page.evaluate(() => window.visualViewport?.scale ?? 1)).toBe(1);

  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.locator('.pinch-peek')).toHaveCount(0);
  expect(await page.evaluate(() => [...document.images].every((i) => i.style.visibility !== 'hidden'))).toBe(true);
});
