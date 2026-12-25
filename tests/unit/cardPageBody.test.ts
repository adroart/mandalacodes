import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderCardBody, renderDeckList } from '../../scripts/cardPageBody';
import { mapCode, mapIching, parseCardMarkdown } from '../../lib/oracle/card-markdown';
import { ulPieceForCard } from '../../utils/universalLanguage';

const NUMBERS = Array.from({ length: 64 }, (_, i) => i + 1);
const manuscript = (n: number) => readFileSync(`oracle/cards/${String(n).padStart(2, '0')}.md`, 'utf8');
const plain = (html: string) => html
  .replace(/<[^>]+>/g, '\n')
  .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

describe('the words in each prerendered card page', () => {
  it.each(NUMBERS)('card %i carries its whole reading and the way to its artwork', (n) => {
    const raw = manuscript(n);
    const html = renderCardBody(n, raw);
    const text = plain(html);
    const parsed = parseCardMarkdown(raw);

    expect(html.match(/<h1>/g)).toHaveLength(1);
    expect(text).toContain(String(parsed.frontmatter.card_name));
    // Every authored paragraph outside Relations (whose bullets and headings
    // the live panel rewrites) reaches the page word for word.
    for (const paragraph of mapCode(parsed)!.reading.split('\n\n')) expect(text).toContain(paragraph);
    for (const name of ['KEYS', 'DESIGN', 'BODY']) {
      for (const sub of parsed.sections[name].subheadings) {
        for (const paragraph of sub.paragraphs) expect(text).toContain(paragraph);
      }
    }
    const iching = mapIching(parsed)!;
    for (const line of iching.lines) expect(text).toContain(line.reading);
    for (const line of [...iching.judgement_lines, ...iching.image_lines]) expect(text).toContain(line);

    const piece = ulPieceForCard(n)!;
    expect(html).toContain(`https://adrianrasmussen.com/creations/${piece.id}?from=mandalacodes&amp;card=${n}`);
    expect(html).toContain(`href="/atlas?piece=${piece.id}"`);
    expect(html).toContain(`href="/wall/${piece.id}"`);
  });

  it('never carries the working notes, leftover markup or an em dash', () => {
    for (const n of NUMBERS) {
      const raw = manuscript(n);
      const text = plain(renderCardBody(n, raw));
      expect(text, `card ${n}`).not.toMatch(/—|\*\*|_[A-Za-z]|undefined|\[FLAG|\.md\b/);
      const lore = (parseCardMarkdown(raw).frontmatter.meta as Record<string, unknown>)?.lore;
      if (typeof lore === 'string' && lore.length > 40) expect(text).not.toContain(lore.slice(0, 40));
    }
  });

  it('escapes authored text and shows only its own related articles', () => {
    const html = renderCardBody(1, manuscript(1), [
      { id: 'a', title: 'Mine <b>', description: 'x', relatedCard: 1 },
      { id: 'b', title: 'Other', description: 'x', relatedCard: 2 },
    ]);
    expect(html).toContain('<a href="/learn/a/">Mine &lt;b&gt;</a>');
    expect(html).not.toContain('Other');
  });

  it('lists all 64 cards for llms.txt', () => {
    const links = renderDeckList('https://mandalacodes.com').match(/^- \[.*?\]\(https:\/\/mandalacodes\.com\/universal-language\/\d+\)/gm);
    expect(links).toHaveLength(64);
  });
});
