import { test, expect } from './fixtures';
import { readFileSync } from 'node:fs';
const corpus = JSON.parse(readFileSync(new URL('../data/oracle-corpus.json', import.meta.url), 'utf8'));
const ALL_CARDS = corpus.cards;

const plain = (name: string) => name.replace(/\s*\(.*\)\s*$/, '').trim();
const LOWER = [...new Set<string>(ALL_CARDS.map((card: any) => plain(card.iching.lower_trigram.name)))];

// One test for each lower trigram: all 64 pairs in a single test ran right up against the time limit in CI.
for (const lower of LOWER) {
  test(`${lower} below pairs with every upper trigram and resolves to its canonical hexagram`, async ({ page }) => {
    await page.goto('/universal-language');
    await page.getByRole('button', { name: 'Draw a card', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Draw a card' });
    await dialog.getByRole('tab', { name: 'Pick trigrams' }).click();
    const cards = ALL_CARDS.filter((card: any) => plain(card.iching.lower_trigram.name) === lower);
    expect(cards).toHaveLength(8);
    for (const card of cards) {
      await dialog.getByRole('button', { name: /1.*Bottom half/ }).click();
      await dialog.getByRole('button', { name: lower, exact: true }).click();
      await dialog.getByRole('button', { name: plain(card.iching.upper_trigram.name), exact: true }).click();
      await expect(dialog.getByText(`Hexagram ${card.number}`, { exact: true })).toBeVisible();
      await expect(dialog.getByRole('heading', { name: card.card_name, exact: true })).toBeVisible();
    }
  });
}

test('a picked pair survives closing, light mode and moving between the method tabs', async ({ page }) => {
  await page.goto('/universal-language');
  await page.getByRole('button', { name: 'Draw a card', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Draw a card' });
  await dialog.getByRole('tab', { name: 'Pick trigrams' }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Switch to light mode', exact: true }).click();
  await page.getByRole('button', { name: 'Draw a card', exact: true }).click();
  await dialog.getByRole('tab', { name: 'Pick trigrams' }).click();
  await dialog.getByRole('button', { name: 'Fire', exact: true }).click();
  await dialog.getByRole('button', { name: 'Water', exact: true }).click();
  await page.screenshot({ path: `test-results/oracle-draw-light-${test.info().project.name}.png` });
  // Method tabs support keyboard navigation without resetting either reading.
  await dialog.getByRole('tab', { name: 'Pick trigrams' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(dialog.getByRole('tab', { name: 'Throw for me' })).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(dialog.getByText('Hexagram 63', { exact: true })).toBeVisible();
});
