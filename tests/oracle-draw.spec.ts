import type { Locator } from '@playwright/test';
import { expect, test, openPart } from './fixtures';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/universal-language');
  await page.getByRole('button', { name: 'Draw a card', exact: true }).first().click();
});

test('selects the lower trigram first, previews the card, and opens it', async ({ page }) => {
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  await dialog.getByRole('tab', { name: 'Pick trigrams' }).click();
  await expect(dialog.getByRole('heading', { name: 'Choose the bottom half' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Fire', exact: true }).click();
  await expect(dialog.getByRole('heading', { name: 'Now choose the top half' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Water', exact: true }).click();
  await expect(dialog.getByText('Hexagram 63', { exact: true })).toBeVisible();
  const bounds = await dialog.boundingBox();
  const viewport = page.viewportSize()!;
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width);
  expect(bounds!.y).toBeGreaterThanOrEqual(0);
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height);
  await expect(dialog.getByRole('button', { name: 'Close draw a card' })).toBeInViewport();
  await expect(dialog.getByText('After Completion', { exact: true })).toBeVisible();
  await expect(dialog.getByLabel('Upper trigram', { exact: true })).toContainText('Water');
  await expect(dialog.getByLabel('Lower trigram', { exact: true })).toContainText('Fire');
  await expect(dialog.getByRole('button', { name: /^Open card \d+$/ }).first()).toBeInViewport();
  await page.screenshot({ path: `test-results/oracle-draw-trigrams-${test.info().project.name}.png` });
  await dialog.getByRole('button', { name: /^Open card \d+$/ }).first().click();
  await expect(page).toHaveURL(/\/universal-language\/63$/);
});

test('allows editing either trigram and restores focus on close', async ({ page }) => {
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  await dialog.getByRole('tab', { name: 'Pick trigrams' }).click();
  await dialog.getByRole('button', { name: 'Heaven', exact: true }).click();
  await dialog.getByRole('button', { name: 'Heaven', exact: true }).click();
  await expect(dialog.getByText('Hexagram 1', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: /1.*Bottom half.*Heaven/ }).click();
  await dialog.getByRole('button', { name: 'Earth', exact: true }).click();
  await expect(dialog.getByText('Hexagram 12', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Draw a card', exact: true }).first()).toBeFocused();
});

for (const moving of [false, true]) {
  test(`coin cast ${moving ? 'keeps changing lines when opened' : 'explains a cast with no changing lines'}`, async ({ page }) => {
    await page.evaluate((moves) => { let toss = 0; Math.random = () => moves ? 0 : (++toss % 3 === 0 ? 0.9 : 0.1); }, moving);
    const dialog = page.getByRole('dialog', { name: 'Draw a card' });
    await expect(dialog.getByRole('tab').first()).toHaveText('Throw here');
    await expect(dialog.getByRole('tab', { name: 'Throw here' })).toHaveAttribute('aria-selected', 'true');
    await dialog.getByRole('button', { name: 'Auto throw', exact: true }).click();
    await expect(dialog.getByRole('figure', { name: 'Your throw' }).getByRole('button', { name: `Open card ${moving ? 2 : 1}`, exact: true })).toBeVisible();
    await expect(dialog.getByRole('figure', { name: 'Changes to' })).toHaveCount(moving ? 1 : 0);
    await expect(dialog.getByText(/Changing lines:/)).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: 'Auto throw', exact: true })).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: 'Throw the coins', exact: true })).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: 'Cast again', exact: true })).toHaveCount(0);
    await expect(dialog.getByRole('button', { name: /^Open card \d+$/ }).first()).toBeInViewport();
    await page.screenshot({ path: `test-results/oracle-draw-${moving ? 'moving' : 'stable'}-${test.info().project.name}.png` });
    await dialog.getByRole('button', { name: /^Open card \d+$/ }).first().click();
    await expect(page).toHaveURL(new RegExp(`/universal-language/${moving ? 2 : 1}$`));
    {
      const entrance = page.getByRole('dialog', { name: 'Card entrance. Tap to begin.' });
      await expect(entrance).toBeVisible();
      await entrance.click();
      await expect(page.getByRole('button', { name: 'Throw the coins', exact: true })).toHaveCount(0);
      if (moving) {
        // The lines that moved are read first, before the card itself (Adrian, 2027-01-01).
        await expect(page.getByRole('heading', { name: 'All six lines are changing' })).toBeInViewport();
        await expect(page.locator('.line-first__words > div')).toHaveCount(6);
        await expect(page.locator('.line-first__words > div > p').first()).not.toBeEmpty();
      } else await expect(page.locator('.line-first')).toHaveCount(0);
      await openPart(page, 'iching');
      await expect(page.getByText('Your throw', { exact: true })).toBeVisible();
      if (moving) await expect(page.getByText('The lines in motion', { exact: true })).toBeVisible();
      if (moving) {
        // The card keeps the other card of the throw in reach, both ways.
        const path = page.getByRole('navigation', { name: 'Your throw' });
        await expect(path.getByText('Where you are', { exact: true })).toBeVisible();
        await path.getByRole('link', { name: /Where you’re moving to/ }).click();
        await expect(page).toHaveURL(/\/universal-language\/1$/);
        await expect(page.getByRole('navigation', { name: 'Your throw' }).getByRole('link', { name: /Where you are/ })).toBeVisible();
      }
    }
  });
}

test('Auto throw plays once and is replaced by the result', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  const coins = dialog.getByRole('button', { name: 'Throw the coins', exact: true });
  await dialog.getByRole('button', { name: 'Auto throw', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Skip to card', exact: true }).click();
  await expect(dialog.getByRole('button', { name: /^Open card \d+$/ }).first()).toBeVisible();
  await expect(coins).toHaveCount(0);
  await dialog.getByRole('tab', { name: 'Pick trigrams' }).click();
  await dialog.getByRole('tab', { name: 'Throw here' }).click();
  await expect(coins).toHaveCount(0);
});

test('the 40 to 54 cast fits as a connected pair on a phone', async ({ page }) => {
  await page.evaluate(() => {
    const tosses = [0,0,0, 0,0,1, 0,1,1, 0,0,1, 0,1,1, 0,1,1];
    let index = 0;
    Math.random = () => tosses[index++ % tosses.length];
  });
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  await dialog.getByRole('button', { name: 'Auto throw', exact: true }).click();
  await expect(dialog.getByRole('figure', { name: 'Your throw' }).getByRole('button', { name: 'Open card 40', exact: true })).toBeVisible();
  await expect(dialog.getByRole('figure', { name: 'Changes to' }).getByRole('button', { name: 'Open card 54', exact: true })).toBeVisible();
  await expect(dialog.getByRole('figure', { name: 'Your throw' })).toContainText('Where you are');
  await expect(dialog.getByRole('figure', { name: 'Changes to' })).toContainText('Where you’re moving to');
  await expect(dialog.getByRole('button', { name: /^Open card \d+$/ }).first()).toBeInViewport();
  await page.screenshot({ path: `test-results/oracle-draw-paired-${test.info().project.name}.png` });
});

test('casting keeps focus in the result and leaves the page behind inert', async ({ page }) => {
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  await expect(page.locator('#root')).toHaveAttribute('inert', '');
  await dialog.getByRole('button', { name: 'Auto throw', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('region', { name: 'Your hexagram' })).toBeFocused();
  await expect(dialog.getByRole('button', { name: /^Open card \d+$/ }).first()).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(page.locator('#root')).not.toHaveAttribute('inert', '');
  await expect(page.getByRole('button', { name: 'Draw a card', exact: true }).first()).toBeFocused();
});

test('the cast plays once with explicit Open buttons and no replay', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => { Math.random = () => 0; });
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  await dialog.getByRole('button', { name: 'Auto throw', exact: true }).click();
  await dialog.getByRole('button', { name: 'Skip to card', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Open card 2', exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Open card 1', exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Replay change', exact: true })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Throw the coins', exact: true })).toHaveCount(0);
  await dialog.locator('.oracle-draw-cast-result').evaluate(element => Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished)));
  await page.screenshot({ path: `test-results/oracle-draw-buttons-${test.info().project.name}.png` });
});

test('trigram preview edits either half without losing the other', async ({ page }) => {
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  await dialog.getByRole('tab', { name: 'Pick trigrams' }).click();
  await dialog.getByRole('button', { name: 'Fire', exact: true }).click();
  await expect(dialog.getByRole('status')).toContainText('Choose the upper trigram');
  await dialog.getByRole('button', { name: 'Water', exact: true }).click();
  await dialog.getByRole('button', { name: 'Edit lower trigram, Fire' }).click();
  await dialog.getByRole('button', { name: 'Water', exact: true }).click();
  await expect(dialog.getByText('Hexagram 29', { exact: true })).toBeVisible();
});

test('trigram selection keeps its frame and joins both halves with uniform spacing', async ({ page }) => {
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  await dialog.getByRole('tab', { name: 'Pick trigrams' }).click();
  const before = await dialog.boundingBox();
  const glyphBefore = await dialog.getByLabel('Combined hexagram', { exact: true }).boundingBox();
  await dialog.getByRole('button', { name: 'Fire', exact: true }).click();
  const middle = await dialog.boundingBox();
  await dialog.getByRole('button', { name: 'Fire', exact: true }).click();
  const after = await dialog.boundingBox();
  const glyphAfter = await dialog.getByLabel('Combined hexagram', { exact: true }).boundingBox();
  expect(after).toEqual(before);
  expect(middle).toEqual(before);
  expect(glyphAfter).toEqual(glyphBefore);
  const close = await dialog.getByRole('button', { name: 'Close draw a card' }).boundingBox();
  const lowerStep = await dialog.getByRole('button', { name: /1.*Bottom half.*Fire/ }).boundingBox();
  expect(lowerStep!.y).toBeGreaterThanOrEqual(close!.y + close!.height);
  const rows = await dialog.locator('.oracle-draw-selection > svg > g').evaluateAll(groups => groups.map(group => (group as SVGGraphicsElement).getBBox().y));
  expect(rows).toEqual([0, 14, 28, 42, 56, 70]);
  await expect(dialog.getByText('Hexagram 30', { exact: true })).toBeVisible();
  await page.screenshot({ path: `test-results/oracle-draw-joined-${test.info().project.name}.png` });
});

test('all eight trigrams and the result fit together without scrolling on a phone', async ({ page }) => {
  test.skip(page.viewportSize()!.width > 600, 'Phone composition');
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  await dialog.getByRole('tab', { name: 'Pick trigrams' }).click();
  const checkFit = async () => {
    const bounds = await dialog.boundingBox();
    const choices = dialog.getByRole('group', { name: /trigram choices/ });
    for (const button of await choices.getByRole('button').all()) {
      const box = await button.boundingBox();
      expect(box!.y).toBeGreaterThanOrEqual(bounds!.y);
      expect(box!.y + box!.height).toBeLessThanOrEqual(bounds!.y + bounds!.height);
      await expect(button).toBeInViewport({ ratio: 1 });
    }
    await expect(dialog.getByLabel('Combined hexagram', { exact: true })).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole('button', { name: /^Open card/ })).toBeInViewport({ ratio: 1 });
    const overflow = await dialog.locator('.oracle-draw-body, .oracle-draw-controls, .oracle-draw-trigrams, .oracle-draw-preview').evaluateAll(elements => elements.map(element => ({ scroll: element.scrollHeight, client: element.clientHeight })));
    for (const size of overflow) expect(size.scroll).toBeLessThanOrEqual(size.client + 1);
  };
  await checkFit();
  await dialog.getByRole('button', { name: 'Fire', exact: true }).click();
  await checkFit();
  await dialog.getByRole('button', { name: 'Fire', exact: true }).click();
  await checkFit();
  await page.screenshot({ path: `test-results/oracle-draw-all-eight-${test.info().project.name}.png` });
});

test('each displayed hexagram opens its own card from one header', async ({ page }) => {
  await page.evaluate(() => { Math.random = () => 0; });
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  await expect(dialog.locator('header')).toHaveCount(1);
  await expect(dialog.getByRole('tablist')).toBeVisible();
  await dialog.getByRole('button', { name: 'Auto throw', exact: true }).click();
  await expect(dialog.getByRole('figure', { name: 'Your throw' }).getByRole('button', { name: 'Open card 2', exact: true })).toBeVisible();
  await expect(dialog.locator('.oracle-draw-footer')).toHaveCount(0);
  await page.screenshot({ path: `test-results/oracle-draw-direct-open-${test.info().project.name}.png` });
  await dialog.getByRole('figure', { name: 'Changes to' }).getByRole('button', { name: 'Open card 1', exact: true }).click();
  await expect(page).toHaveURL(/\/universal-language\/1$/);
});

test('dialog keeps the same size across both methods and the cast result', async ({ page }) => {
  await page.evaluate(() => { Math.random = () => 0; });
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  const original = await dialog.boundingBox();
  await dialog.getByRole('tab', { name: 'Pick trigrams' }).click();
  expect(await dialog.boundingBox()).toEqual(original);
  await dialog.getByRole('button', { name: 'Fire', exact: true }).click();
  await dialog.getByRole('button', { name: 'Fire', exact: true }).click();
  expect(await dialog.boundingBox()).toEqual(original);
  await dialog.getByRole('tab', { name: 'Throw here' }).click();
  expect(await dialog.boundingBox()).toEqual(original);
  await dialog.getByRole('button', { name: 'Auto throw', exact: true }).click();
  await expect(dialog.getByRole('figure', { name: 'Your throw' })).toBeVisible();
  expect(await dialog.boundingBox()).toEqual(original);
  await dialog.getByRole('tab', { name: 'Pick trigrams' }).click();
  expect(await dialog.boundingBox()).toEqual(original);
  await dialog.getByRole('tab', { name: 'Throw here' }).click();
  expect(await dialog.boundingBox()).toEqual(original);
  await page.screenshot({ path: `test-results/oracle-draw-steady-${test.info().project.name}.png` });
});

test('the dialog never fades with the page behind it, so the site menu cannot show through', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/universal-language');
  // Stretch the page's 0.3s fade-in so the click below reliably lands during it, as a quick tap does.
  await page.addStyleTag({ content: '.route-fade-in { animation-duration: 60s !important; }' });
  await page.getByRole('button', { name: 'Draw a card', exact: true }).first().click();
  // The page fades in for 0.3s. If the dialog lives inside that fading page it fades with it,
  // and the site menu behind shows through its top bar. Every ancestor must be fully opaque.
  const opacity = await page.evaluate(() => {
    let value = 1;
    for (let el: Element | null = document.querySelector('.oracle-draw'); el; el = el.parentElement) value *= Number(getComputedStyle(el).opacity);
    return value;
  });
  expect(opacity).toBe(1);
});

// Both pages ask for viewport-fit=cover, so on an iPhone the full-screen dialog runs under
// the status bar. Until 2026-10-31 nothing stepped it in: the method tabs (then at the top) and the close
// button sat under the clock, half hidden and hard to tap. Chromium can emulate the insets.
test('on a notched phone the tabs and close button clear the status bar', async ({ page, browserName }) => {
  test.skip(page.viewportSize()!.width > 600 || browserName !== 'chromium', 'Phone safe area, emulated through Chromium');
  const top = 47, bottom = 34;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom, left: 0, right: 0 } });
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  expect((await dialog.getByRole('button', { name: 'Close draw a card' }).boundingBox())!.y).toBeGreaterThanOrEqual(top);
  // The ways to draw sit at the foot, so it is the home indicator they must clear.
  const ways = await dialog.getByRole('tablist').boundingBox();
  expect(ways!.y + ways!.height).toBeLessThanOrEqual(page.viewportSize()!.height - bottom + 1);
  await page.screenshot({ path: `test-results/oracle-draw-safe-area-${test.info().project.name}.png` });
});

/* People who throw real coins say what landed, coin by coin (Adrian,
   2026-12-15): tap each coin to heads or tails, then set the line. Heads count
   3 and tails 2, the first throw is the bottom line, and the sixth line brings
   up the same result as a cast on screen. */
test('own coins: six throws build the card from the bottom and open it with its changing lines', async ({ page }) => {
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  await dialog.getByRole('tab', { name: 'My own coins' }).click();
  await expect(dialog.getByRole('heading', { name: 'Your own coins' })).toBeVisible();
  const enter = async (heads: number) => {
    for (let coin = 1; coin <= 3; coin++) {
      const button = dialog.getByRole('button', { name: new RegExp(`^Coin ${coin}:`) });
      await button.click();
      if (coin > heads) await button.click();
    }
    await dialog.getByRole('button', { name: /^Set line/ }).click();
  };
  // The line cannot be set until every coin has been turned.
  await expect(dialog.getByRole('button', { name: 'Set line 1' })).toBeDisabled();
  await enter(2);
  await expect(dialog.getByRole('button', { name: 'Set line 2' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Undo last line' }).click();
  await expect(dialog.getByRole('button', { name: 'Set line 1' })).toBeVisible();
  // Line 1 to 6: 8, 9, 7, 7, 8, 7. Yin, moving yang, yang, yang, yin, yang:
  // Wind below Fire is 50; line 2 changes, giving Mountain below Fire, 56.
  for (const heads of [2, 3, 1, 1, 2, 1]) await enter(heads);
  await expect(dialog.getByRole('figure', { name: 'Your throw' }).getByRole('button', { name: 'Open card 50', exact: true })).toBeVisible();
  await expect(dialog.getByRole('figure', { name: 'Changes to' }).getByRole('button', { name: 'Open card 56', exact: true })).toBeVisible();
  await expect(dialog.getByText('The gold line is changing.', { exact: false })).toBeVisible();
  await dialog.getByRole('button', { name: 'Open card 50' }).click();
  await expect(page).toHaveURL(/\/universal-language\/50$/);
});

test('own coins: the three ways sit side by side and keep their own place', async ({ page }) => {
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  await expect(dialog.getByRole('tab')).toHaveText(['Throw here', 'My own coins', 'Pick trigrams']);
  await dialog.getByRole('tab', { name: 'My own coins' }).click();
  await dialog.getByRole('button', { name: /^Coin 1:/ }).click();
  await dialog.getByRole('tab', { name: 'Throw here' }).click();
  await expect(dialog.getByRole('button', { name: 'Throw the coins' })).toBeVisible();
});

/* The coins are tapped, one tap for each of the six throws, and Auto throw below finishes the card
   (Adrian, 2026-12-31). It keeps the lines already thrown. */
const placed = (dialog: Locator) => dialog.locator('.oracle-draw-build .oracle-draw-bar.is-placed');
const totals = (dialog: Locator) => dialog.locator('.oracle-draw-build-row').evaluateAll(rows => rows.map(row => row.getAttribute('data-value') ?? ''));

test('tapping the coins: six taps throw six lines, and a double tap throws one', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  const coins = dialog.getByRole('button', { name: 'Throw the coins', exact: true });
  await expect(coins).toHaveAccessibleDescription('Tap the coins for throw 1 of 6');
  await page.screenshot({ path: `test-results/oracle-draw-tap-start-${test.info().project.name}.png` });
  await coins.dblclick();
  await expect(coins).toHaveAccessibleDescription('Tap the coins for throw 2 of 6');
  await expect(placed(dialog)).toHaveCount(1);
  for (let line = 2; line <= 5; line++) {
    await coins.click();
    await expect(coins).toHaveAccessibleDescription(`Tap the coins for throw ${line + 1} of 6`);
    await expect(placed(dialog)).toHaveCount(line);
    if (line === 3) await page.screenshot({ path: `test-results/oracle-draw-tap-three-${test.info().project.name}.png` });
  }
  await expect(dialog.getByRole('button', { name: /^Open card \d+$/ })).toHaveCount(0);
  await coins.click();
  await expect(dialog.getByRole('button', { name: /^Open card \d+$/ }).first()).toBeVisible({ timeout: 12_000 });
});

test('throwing it yourself is the main button, Auto throw is the quieter one beside it, and each press is one line', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  const own = dialog.getByRole('button', { name: 'Throw', exact: true });
  await expect(own).toHaveClass(/oracle-draw-primary/);
  await expect(dialog.getByRole('button', { name: 'Auto throw', exact: true })).toHaveClass(/oracle-draw-secondary/);
  await expect(own).toBeInViewport({ ratio: 1 });
  await own.dblclick();
  await expect(dialog.locator('.oracle-draw-build-row .is-placed')).toHaveCount(1);
  await expect(own).toHaveAttribute('aria-disabled', 'false');
  await page.waitForTimeout(400);
  await expect(dialog.locator('.oracle-draw-build-row .is-placed')).toHaveCount(1);
  await own.click();
  await expect(dialog.locator('.oracle-draw-build-row .is-placed')).toHaveCount(2);
});

test('throw a few, then Auto finish: the thrown lines stay and each line left opens in turn, even from mid-air', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => { Math.random = () => 0.9; });
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  const own = dialog.getByRole('button', { name: 'Throw', exact: true });
  await own.click();
  await expect(own).toHaveAttribute('aria-disabled', 'false');
  // The second throw is still in the air when Auto finish is pressed. It lands and is kept.
  await own.click();
  await page.evaluate(() => {
    Math.random = () => 0.1;
    const seen: string[] = []; (window as unknown as { seen: string[] }).seen = seen;
    const look = () => {
      const made = document.querySelector('.oracle-draw-made');
      const step = `${document.querySelectorAll('.oracle-draw-build .is-placed').length}${made ? ' opening' : ''}`;
      if (document.querySelector('.oracle-draw-build') && seen[seen.length - 1] !== step) seen.push(step);
      requestAnimationFrame(look);
    };
    look();
  });
  await dialog.getByRole('button', { name: 'Auto finish', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Open card 19', exact: true })).toBeVisible({ timeout: 25_000 });
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual(
    ['1', ...[1, 2, 3, 4, 5].flatMap(held => [`${held} opening`, `${held + 1}`])]);
});

test('tapping the coins: Auto throw keeps the lines already thrown and adds the rest', async ({ page }) => {
  // Two taps of three heads (9, 9), then Auto throw lands three tails each time (6, 6, 6, 6).
  await page.evaluate(() => { Math.random = () => 0.9; });
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  const coins = dialog.getByRole('button', { name: 'Throw the coins', exact: true });
  await coins.click();
  await expect(coins).toHaveAccessibleDescription('Tap the coins for throw 2 of 6');
  await coins.click();
  await expect(coins).toHaveAccessibleDescription('Tap the coins for throw 3 of 6');
  // The tabs keep their own place, so looking at another way loses nothing.
  await dialog.getByRole('tab', { name: 'Pick trigrams' }).click();
  await dialog.getByRole('tab', { name: 'Throw here' }).click();
  expect(await totals(dialog)).toEqual(['', '', '', '', '9', '9']);
  await page.evaluate(() => { Math.random = () => 0.1; });
  await dialog.getByRole('button', { name: 'Auto finish', exact: true }).click();
  expect(await totals(dialog)).toEqual(['6', '6', '6', '6', '9', '9']);
  // Lines 1 and 2 solid, the rest broken: Lake below Earth is 19, and every line turns, giving 33.
  await expect(dialog.getByRole('button', { name: 'Open card 19', exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Open card 33', exact: true })).toBeVisible();
});

test('tapping the coins works from the keyboard, and focus follows Auto throw', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  const coins = dialog.getByRole('button', { name: 'Throw the coins', exact: true });
  await coins.focus();
  await page.keyboard.press('Enter');
  await expect(placed(dialog)).toHaveCount(1);
  await expect(coins).toBeFocused();
  await expect(dialog.getByRole('status')).toContainText('Throw 2 of 6.');
  await page.keyboard.press('Space');
  await expect(placed(dialog)).toHaveCount(2);
  await dialog.getByRole('button', { name: 'Auto finish', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('button', { name: 'Pause', exact: true })).toBeFocused();
  await dialog.getByRole('button', { name: 'Skip to card', exact: true }).click();
  await expect(dialog.getByRole('region', { name: 'Your hexagram' })).toBeFocused();
});

test('the coins, all six lines and Auto throw fit on the screen without scrolling', async ({ page }) => {
  test.skip(page.viewportSize()!.height <= 620, 'Very short screens scroll by design');
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  await expect(dialog.getByRole('button', { name: 'Throw the coins', exact: true })).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByRole('button', { name: 'Auto throw', exact: true })).toBeInViewport({ ratio: 1 });
  const size = await dialog.locator('.oracle-draw-coins-stage').evaluate(el => ({ scroll: el.scrollHeight, client: el.clientHeight }));
  expect(size.scroll).toBeLessThanOrEqual(size.client + 1);
});

/* Adrian, 2027-01-01: the three coins are thrown, then the line they make is seen, then the hexagram
   with that line in it, and then again, six times, from one press of Auto throw. */
test('a new line has its own colour until it lands, then takes the hexagram\'s', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => { Math.random = () => 0.9; });
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  await dialog.getByRole('button', { name: 'Throw', exact: true }).click();
  const colour = (selector: string) => dialog.locator(selector).first().evaluate(element => getComputedStyle(element).color);
  await expect(dialog.locator('.oracle-draw-made')).toBeVisible();
  const made = await colour('.oracle-draw-made');
  // In this order down the screen: the coins, the line they made, the words for it, the hexagram.
  const tops = await dialog.evaluate(element => ['.oracle-draw-coin', '.oracle-draw-new', '.oracle-draw-caption', '.oracle-draw-build'].map(part => element.querySelector(part)!.getBoundingClientRect().top));
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  expect(made).not.toBe(await colour('.oracle-draw-caption'));
  await expect(dialog.locator('.oracle-draw-made')).toHaveCount(0);
  // Three heads is a changing line: it settles into the same gold as the words that say so.
  await expect.poll(() => colour('.oracle-draw-build .is-placed')).not.toBe(made);
  await page.waitForTimeout(800);
  expect(await colour('.oracle-draw-build .is-placed')).toBe(await dialog.locator('.oracle-draw-coin.is-heads').first().evaluate(element => getComputedStyle(element).backgroundColor));
});

test('Auto throw shows the coins, then their line, then the hexagram with it, six times', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => { Math.random = () => 0.9; });
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  await expect(dialog.getByRole('heading', { name: 'Hold your question' })).toBeVisible();
  await expect(dialog.getByText('Six lines make a hexagram', { exact: false })).toBeVisible();
  await dialog.evaluate(element => {
    const seen: string[] = [];
    (window as any).seen = seen;
    const look = () => {
      const faces = [...element.querySelectorAll('.oracle-draw-coin-face')].filter(face => face.textContent).length;
      const words = element.querySelector('.oracle-draw-caption')?.textContent?.trim();
      // The coins and the words are still there to read while the line appears and goes down.
      const readable = faces === 3 && words === 'A solid line, changing';
      const placed = element.querySelectorAll('.oracle-draw-build .is-placed').length;
      const thrown = Number(element.querySelector('.oracle-draw-say h3')?.textContent?.match(/Line (\d)/)?.[1] ?? 0);
      const step = element.querySelector('.oracle-draw-made') ? 'line' : placed < thrown && faces === 3 ? 'coins' : `hexagram ${placed}`;
      const now = (step === 'line' || (thrown && placed === thrown)) && !readable ? `${step}, words gone` : step;
      if (element.querySelector('.oracle-draw-build') && seen[seen.length - 1] !== now) seen.push(now);
    };
    new MutationObserver(look).observe(element, { subtree: true, childList: true, characterData: true, attributes: true });
  });
  await dialog.getByRole('button', { name: 'Auto throw', exact: true }).click();
  await expect(dialog.getByRole('button', { name: /^Open card \d+$/ }).first()).toBeVisible({ timeout: 30_000 });
  expect(await page.evaluate(() => (window as any).seen)).toEqual(['hexagram 0', ...[1, 2, 3, 4, 5, 6].flatMap(line => ['coins', 'line', `hexagram ${line}`])]);
});

test('the hexagram has the square, heavy shape of a printed I Ching', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  await dialog.getByRole('button', { name: 'Throw', exact: true }).click();
  const bars = await dialog.locator('.oracle-draw-build .oracle-draw-bar').evaluateAll(all => all.map(bar => { const box = bar.getBoundingClientRect(); return { top: box.top, bottom: box.bottom, width: box.width, height: box.height }; }));
  expect(bars).toHaveLength(6);
  const ratio = (bars[5].bottom - bars[0].top) / bars[0].width;
  expect(ratio).toBeGreaterThan(0.95);
  expect(ratio).toBeLessThan(1.1);
  // Each line is thicker than the space to the next one.
  expect(bars[0].height).toBeGreaterThan(bars[1].top - bars[0].bottom);
});
