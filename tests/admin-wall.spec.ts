import { expect, test } from './fixtures';
import type { Page } from '@playwright/test';

/** Hiding abusive words is the one admin job on this site, so it must open. */
const signedIn = async (page: Page, adminStatus = 200) => {
  await page.route('**/api/auth/get-session**', (route) => route.fulfill({
    json: {
      session: { id: 's1', userId: 'u1', expiresAt: '2099-01-01T00:00:00.000Z' },
      user: { id: 'u1', email: 'owner@example.com', name: 'Owner', emailVerified: true },
    },
  }));
  await page.route('**/api/oracle/reflections/capability', (route) => route.fulfill({
    status: adminStatus, json: adminStatus === 200 ? { ok: true, admin: true } : { ok: false },
  }));
};

const word = (n: number) => ({
  id: `w${n}`, pieceId: 'UL-104', text: `Word number ${n}`, name: 'Ana', email: 'ana@example.com', createdAt: '2026-12-02T00:00:00.000Z',
});

test('the old admin address opens the words, and one can be hidden and shown again', async ({ page }) => {
  await signedIn(page);
  const sent: unknown[] = [];
  let failOnce = true;
  await page.route('**/api/wall/admin**', (route) => {
    if (route.request().method() === 'POST') {
      if (failOnce) { failOnce = false; return route.fulfill({ status: 503, json: { ok: false } }); }
      sent.push(route.request().postDataJSON());
      return route.fulfill({ json: { ok: true } });
    }
    const after = new URL(route.request().url()).searchParams.get('after');
    return route.fulfill({ json: after ? { ok: true, intentions: [word(1)], next: null } : { ok: true, intentions: [word(3), word(2)], next: 'place-2' } });
  });

  await page.goto('/admin/atlas');
  await expect(page).toHaveURL(/\/admin\/wall$/);
  const first = page.getByRole('article').filter({ hasText: 'Word number 3' });
  await first.getByRole('button', { name: 'Hide' }).click();
  await expect(first.getByRole('alert')).toHaveText('That did not change. Please try again.');
  await first.getByRole('button', { name: 'Hide' }).click();
  await expect(first.getByText('Hidden from the wall')).toBeVisible();
  await first.getByRole('button', { name: 'Show again' }).click();
  await expect(first.getByRole('button', { name: 'Hide' })).toBeVisible();
  expect(sent).toEqual([{ id: 'w3', hidden: true }, { id: 'w3', hidden: false }]);

  await page.getByRole('button', { name: 'Show earlier words' }).click();
  await expect(page.getByText('Word number 1', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('someone who is not the admin sees no words', async ({ page }) => {
  await signedIn(page, 403);
  let asked = false;
  await page.route('**/api/wall/admin**', (route) => { asked = true; return route.fulfill({ status: 403, json: { ok: false } }); });
  await page.goto('/admin/wall');
  await expect(page.getByRole('heading', { name: 'Not an admin.' })).toBeVisible();
  expect(asked).toBe(false);
});
