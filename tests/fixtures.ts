/**
 * The suite's `test`, with one standing rule: no spec ever reads metered
 * production media.
 *
 * Images are delivered through the same-origin /media route. A fresh
 * browser context (which is every Playwright test) has no cache, so each test
 * that opens a page pulls that page's artwork again from the origin. On
 * 2026-09-12 this suite, running ~35 times in CI, delivered 200K images and
 * 70 GB in one day: nearly three times the free plan's monthly allowance,
 * and the account locked.
 *
 * So every media request is answered with a 1x1 transparent PNG, by the
 * shared stub in tests/shared/media-stub.ts,
 * instead of leaving the machine. `<img>` elements still fire `load`, so any
 * timing that waits on images is unchanged; nothing in the suite asserts on
 * pixels from the artwork itself. The one spec that reads the live site
 * (live-oracle-cards) is opt-in and stays on the real network.
 *
 * Specs import `test` and `expect` from here, never from '@playwright/test'
 * directly; that is what makes the rule impossible to forget.
 */
import { expect, test as base, type Page } from '@playwright/test';
import { stubMeteredMedia } from './shared/media-stub';

export * from '@playwright/test';

export const test = base.extend({
  context: async ({ context }, use) => {
    await stubMeteredMedia(context, /\/media\//);
    await use(context);
  },
});

/** The card page shows seven names; each opens its own part and closes the one before
    (Adrian, 2027-01-01). Ids: ul, iching, genekeys, humandesign, body, relations, artwork. */
export const partName = (page: Page, id: string) => page.locator(`.card-reading [data-fold-row="${id}"] > button`);
export async function openPart(page: Page, id: string) {
  const name = partName(page, id);
  // Arriving on another card closes every part, so a press that lands during the change is made again.
  await expect(async () => {
    if (await name.getAttribute('aria-expanded', { timeout: 2_000 }) !== 'true') await name.click({ timeout: 2_000 });
    await expect(name).toHaveAttribute('aria-expanded', 'true', { timeout: 500 });
  }).toPass({ timeout: 10_000 });
}
