/**
 * The words of the deck page as plain HTML, for readers that never run the
 * page's code. The home address opens the same page, so it carries the same
 * words. scripts/prerender-cards.ts puts them under the loading screen, where
 * the app replaces them the moment it starts.
 *
 * The live page is drawn from generated markup, so its sentences are repeated
 * here word for word. tests/unit/deckPageBody.test.ts fails if the two differ.
 */
import { CARD_BY_NUMBER } from '../data/oracleData';
import { cardHref, escapeHtml, h2, link, list, section } from './cardPageBody';

export const DECK_WORDS = {
  title: 'Universal Language',
  subtitle: 'exploring the sixty-four',
  verses: [
    ['An instrument of attunement', 'through the cycles of change.'],
    ['For clarity, compassion, and harmony', 'in our thoughts, words, and actions.'],
    ['Beyond the head in through the heart', 'devoted to the perfection of this moment.'],
  ],
  note: 'Each card carries a hexagram from the I Ching, a Gene Key, and a gate from Human Design. Nothing needs to be understood to speak with them.',
  systemsHeading: 'Four systems, one frequency',
  systems: [
    ['I Ching', "The 64 hexagrams. Each card's six-line figure, the ancient Book of Changes, read here as living code."],
    ['Gene Keys', 'Shadow, Gift, and Siddhi: the spectrum each code travels, from reactive pattern to its realized essence.'],
    ['Human Design', 'The gate, where the code lives in the bodygraph, and how its energy wants to move through a life.'],
    ['Tarot', 'The codon rings gather the 64 into the Major Arcana, the archetypal throughline that orders the deck.'],
  ],
  systemsClose: 'Every card is one frequency spoken in four languages. The connections between them are the grammar of the whole.',
} as const;

const cards = () => [...CARD_BY_NUMBER.values()].sort((a, b) => a.number - b.number);

export function renderDeckBody(): string {
  const w = DECK_WORDS;
  return [
    '<article>',
    `<header>\n<h1>${w.title}</h1>\n<p>${w.subtitle}</p>\n${w.verses.map((lines) => `<p>${lines.join('<br />\n')}</p>`).join('\n')}\n</header>`,
    section(
      h2('The 64 cards'),
      `<p>${w.note}</p>`,
      list(cards().map((c) =>
        `${link(cardHref(c.number), `${c.number}. ${c.card_name}`)}: ${escapeHtml(`Hexagram ${c.number}, ${c.iching.hexagram_name}. Gene Key ${c.number}: ${c.gene_keys.shadow}, ${c.gene_keys.gift}, ${c.gene_keys.siddhi}. Human Design gate ${c.human_design.gate}, ${c.human_design.keyword}.`)}`)),
    ),
    section(
      h2(w.systemsHeading),
      ...w.systems.map(([label, body]) => `<p><strong>${label}</strong>: ${escapeHtml(body)}</p>`),
      `<p>${w.systemsClose}</p>`,
    ),
    `<nav>${[
      link('/the-systems', 'The Systems'),
      link('/learn/', 'Learn'),
      link('/atlas', 'The Atlas'),
      link('/light-codes', 'Light Codes'),
      link('/wall', 'The intention wall'),
      link('https://adrianrasmussen.com/creations', 'See all the artwork'),
      link('/about', 'About'),
      link('/artists/adrian-rasmussen', 'The artist'),
    ].join(' · ')}</nav>`,
    '</article>',
  ].join('\n');
}

/** The deck as structured data: one collection listing its 64 pages in order. */
export function deckSchema(siteUrl: string, name: string, description: string) {
  const url = `${siteUrl}/universal-language`;
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${url}#deck`,
    name,
    url,
    description,
    isPartOf: { '@id': `${siteUrl}/#website` },
    creator: { '@type': 'Person', name: 'Adrian Rasmussen' },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: 64,
      itemListElement: cards().map((c) => ({
        '@type': 'ListItem', position: c.number, name: c.card_name, url: `${siteUrl}${cardHref(c.number)}`,
      })),
    },
  };
}
