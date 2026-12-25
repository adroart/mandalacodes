import { expect, test } from './fixtures';

/** A wall larger than one page: every earlier word can still be opened. */
test('earlier words open below the newest, and a failed page can be tried again', async ({ page }) => {
  const words = (from: number, count: number) =>
    Array.from({ length: count }, (_, i) => ({
      id: `w${from - i}`,
      pieceId: 'UL-104',
      text: `Word number ${from - i}`,
      createdAt: '2026-12-02T00:00:00.000Z',
    }));
  let failOnce = true;
  await page.route('**/api/wall**', (route) => {
    const after = new URL(route.request().url()).searchParams.get('after');
    if (after && failOnce) {
      failOnce = false;
      return route.fulfill({ status: 503, body: '{}' });
    }
    const body = after
      ? { ok: true, intentions: words(50, 50), next: null }
      : { ok: true, intentions: words(250, 200), next: 'place-200' };
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });

  await page.goto('/wall/UL-104');
  await expect(page.getByText('200+ intentions held in this piece')).toBeVisible();
  await expect(page.getByText("stays with the piece for good")).toBeVisible();
  const more = page.getByRole('button', { name: 'Show earlier words' });
  await more.click();
  await expect(page.getByText('Those did not open. Please try again.')).toBeVisible();
  await more.click();
  await expect(page.getByText('Word number 1', { exact: true })).toBeVisible();
  await expect(page.getByText('250 intentions held in this piece')).toBeVisible();
  await expect(more).toHaveCount(0);
});
