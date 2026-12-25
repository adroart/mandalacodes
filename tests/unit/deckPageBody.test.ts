import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { DECK_WORDS, deckSchema, renderDeckBody } from '../../scripts/deckPageBody';
import { INDEX_CARDS } from '../../data/oracleIndex';
import { onRequest } from '../../functions/index.js';

const flat = (s: string) => s.replace(/<br \/>/g, ' ').replace(/\s+/g, ' ');

describe('the words in the prerendered deck and home page', () => {
  it('says exactly what the live page says', () => {
    const markup = flat(readFileSync('components/oracle/entry/generated/OracleEntry.generated.tsx', 'utf8'));
    const page = flat(readFileSync('components/oracle/entry/OracleEntryPage.tsx', 'utf8'));
    for (const words of [DECK_WORDS.title, DECK_WORDS.subtitle, DECK_WORDS.note]) expect(markup).toContain(`> ${words} </`);
    for (const lines of DECK_WORDS.verses) expect(markup).toContain(`> ${lines.join(' ')} </p>`);
    for (const words of [DECK_WORDS.systemsHeading, DECK_WORDS.systemsClose, ...DECK_WORDS.systems.flat()]) expect(page).toContain(words);
  });

  it('links all 64 cards by name', () => {
    const html = renderDeckBody();
    expect(html.match(/<h1>/g)).toHaveLength(1);
    expect(INDEX_CARDS).toHaveLength(64);
    for (const card of INDEX_CARDS) {
      expect(html).toContain(`<a href="/universal-language/${card.number}">${card.number}. ${card.card_name.replace(/&/g, '&amp;')}</a>`);
    }
    expect(html).not.toMatch(/—|undefined/);
    expect(deckSchema('https://mandalacodes.com', 'n', 'd').mainEntity.itemListElement).toHaveLength(64);
  });
});

describe('the home address', () => {
  const call = (address: string, file: string) => {
    const next = vi.fn(async () => new Response('shell'));
    const fetch = vi.fn(async () => new Response(file));
    return { next, run: onRequest({ request: new Request(address), env: { ASSETS: { fetch } }, next }) };
  };
  it('serves the page with the words', async () => {
    const { next, run } = call('https://mandalacodes.com/?draw=1', '<main class="card-words">words</main>');
    expect(await (await run).text()).toContain('words');
    expect(next).not.toHaveBeenCalled();
  });
  it('keeps the plain shell on the lights site and when the file is missing', async () => {
    expect(await (await call('https://led.mandalacodes.com/', '<main class="card-words">').run).text()).toBe('shell');
    expect(await (await call('https://mandalacodes.com/', 'plain').run).text()).toBe('shell');
  });
});
