import { test, expect } from './fixtures';
import { buildHologeneticProfile } from '../lib/astrology/profile';
import { placeToUtc } from '../lib/astrology/places';
import { POSITION_KEYS } from '../data/profilePositions';

/* Build a real, valid StoredProfile the same way the app does, so the seeded
   localStorage entry passes loadProfile()'s validity gate (needs place.tzId +
   computed.lifesWork). Inject before navigation, per the auth-in-tests rule. */
function makeProfile() {
  const inputs = {
    date: '1990-06-15',
    time: '14:30',
    place: { label: 'Jakarta, Indonesia', lat: -6.2146, lng: 106.8451, tzId: 'Asia/Jakarta' },
  };
  const utcBirth = placeToUtc(inputs.date, inputs.time, inputs.place.tzId);
  const computed = buildHologeneticProfile({ utcBirth } as any);
  return { inputs, computed, updatedAt: new Date().toISOString() };
}

const KEY = 'ul.profile.v1';

test('no birth moment: rail invites, no card glows', async ({ page }) => {
  await page.goto('/universal-language');
  await expect(page.getByText('Enter your birth time', { exact: true })).toBeVisible();
  await expect(page.locator('[data-oe-yours="1"]')).toHaveCount(0);
});

test('birth moment set: the guide names the cards, the deck fills them', async ({ page }) => {
  const profile = makeProfile();
  const yourGates = new Set(POSITION_KEYS.map((k) => (profile.computed as any)[k]?.gate).filter(Boolean));

  await page.addInitScript(([key, val]) => {
    window.localStorage.setItem(key as string, val as string);
  }, [KEY, JSON.stringify(profile)] as const);

  await page.goto('/universal-language');

  // The rail switched to the birthday guide: one line per chart position,
  // each opening its card.
  await expect(page.getByRole('heading', { name: 'Your birthday on the sixty-four' })).toBeVisible();
  await expect(page.locator('[data-oe="birthrow"]')).toHaveCount(POSITION_KEYS.length);
  const lifesWork = (profile.computed as any).lifesWork.gate;
  await expect(page.locator('[data-oe="birthrow"]').first()).toHaveAttribute('href', `/universal-language/${lifesWork}`);

  // The deck glows exactly the profile's distinct gates (I Ching view default).
  const glowing = page.locator('[data-oe="ichgrid"] [data-oe-yours="1"]');
  await expect(glowing).toHaveCount(yourGates.size);
  expect(yourGates.size).toBeGreaterThan(0);

  // Every cell keeps its number, and a birthday cell says what it is at its
  // foot instead of in the number's place.
  const cell = page.locator(`[data-oe="ichgrid"] [data-oe-num="${lifesWork}"]`);
  await expect(cell.locator('[data-oe="cardnum"]')).toHaveText(String(lifesWork));
  await expect(cell.locator('[data-oe="cardnum"]')).toBeVisible();
  expect(await cell.evaluate((el) => getComputedStyle(el, '::after').content)).toContain("Life's Work");

  // The deck is still a perfect grid: 64 cells of one size.
  const sizes = await page.locator('[data-oe="ichgrid"] [data-oe-num]').evaluateAll((els) =>
    els.map((el) => { const r = el.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; }));
  expect(sizes).toHaveLength(64);
  expect(new Set(sizes).size).toBe(1);

  await page.screenshot({ path: 'test-results/oracle-entry-codes-glow.png', fullPage: false });
});

test('linked profile invitation routes to the Hologenetic profile', async ({ page }) => {
  const profile = makeProfile();
  await page.addInitScript(([key, val]) => {
    window.localStorage.setItem(key as string, val as string);
  }, [KEY, JSON.stringify(profile)] as const);

  await page.goto('/universal-language');
  await page.getByRole('link', { name: 'Your birthday chart →' }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole('button', { name: 'Share', exact: true })).toBeVisible();
});

test('a birthday card still opens on one tap', async ({ page }) => {
  const profile = makeProfile();
  await page.addInitScript(([key, val]) => {
    window.localStorage.setItem(key as string, val as string);
  }, [KEY, JSON.stringify(profile)] as const);

  await page.goto('/universal-language');
  const gate = (profile.computed as any).attraction.gate;
  await page.locator(`[data-oe="ichgrid"] [data-oe-num="${gate}"] > button`).click();
  await expect(page).toHaveURL(new RegExp(`/universal-language/${gate}$`), { timeout: 8000 });
});
