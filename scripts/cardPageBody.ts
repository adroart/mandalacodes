/**
 * The words of one card page as plain HTML, for readers that never run the
 * page's code: most AI crawlers, link previews, and search engines on their
 * first pass. scripts/prerender-cards.ts puts this inside #root, where the app
 * replaces it with the live reading the moment it starts.
 *
 * Every word comes from the card's manuscript (oracle/cards/NN.md) through the
 * same mappers the live reading uses, and it holds only what the live page
 * shows. The manuscript's working notes (sources, lore) never reach it.
 */
import { CARD_BY_NUMBER } from '../data/oracleData';
import { ARTWORK_PATH_COPY as ART, artworkFacts } from '../components/oracle/artworkPathCopy';
import { artDesignHref } from '../lib/atlas/artSite';
import {
  mapBody, mapCode, mapDesign, mapIching, mapKeys, mapRelations, parseCardMarkdown,
  type YamlValue,
} from '../lib/oracle/card-markdown';
import { buildBars } from '../lib/oracle/relationBars';
import { ulAltText, ulCardImageUrl, ulPieceForCard } from '../utils/universalLanguage';

export interface LibraryArticle { id: string; title: string; description: string; relatedCard: number }

export function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const paras = (text?: string): string =>
  (text ?? '').split('\n\n').map((p) => p.trim()).filter(Boolean).map((p) => `<p>${escapeHtml(p)}</p>`).join('\n');
export const h2 = (text: string) => `<h2>${escapeHtml(text)}</h2>`;
const h3 = (text: string) => `<h3>${escapeHtml(text)}</h3>`;
export const link = (href: string, text: string) => `<a href="${escapeHtml(href)}">${escapeHtml(text)}</a>`;
export const list = (items: string[]) => `<ul>\n${items.map((item) => `<li>${item}</li>`).join('\n')}\n</ul>`;
export const section = (...parts: string[]) => `<section>\n${parts.filter(Boolean).join('\n')}\n</section>`;
const named = (label: string, name?: string) => (name ? `${label} · ${name}` : label);
export const cardHref = (number: number) => `/universal-language/${number}`;

export function renderCardBody(number: number, manuscript: string, articles: LibraryArticle[] = []): string {
  const context = `oracle/cards/${String(number).padStart(2, '0')}.md`;
  const parsed = parseCardMarkdown(manuscript, context);
  const card = CARD_BY_NUMBER.get(number);
  const code = mapCode(parsed);
  const iching = mapIching(parsed);
  const keys = mapKeys(parsed);
  const design = mapDesign(parsed);
  const body = mapBody(parsed);
  const relations = mapRelations(parsed);
  const piece = ulPieceForCard(number);
  if (!card || !code || !iching || !keys || !design || !body || !relations || !piece) {
    throw new Error(`[prerender] ${context}: a part of the reading or its artwork is missing`);
  }
  const meta = parsed.frontmatter.meta as Record<string, YamlValue> | undefined;
  const glance = typeof meta?.centre === 'string' ? meta.centre : '';

  const kin = buildBars(number, card.human_design.gate, relations, undefined).map((bar) => [
    h3(`${bar.label}: ${bar.kin}`),
    bar.code != null ? `<p>${bar.bond ? `${escapeHtml(bar.bond)}. ` : ''}${link(cardHref(bar.code), bar.detail ?? bar.kin)}</p>` : '',
    ...bar.paras.map((p) => `<p>${escapeHtml(p)}</p>`),
    bar.members?.length ? list(bar.members.map((m) => link(cardHref(m.code), `${m.name}, code ${m.code}`))) : '',
  ].filter(Boolean).join('\n'));

  const facts = artworkFacts(piece);
  const related = articles.filter((article) => article.relatedCard === number).slice(0, 3);

  return [
    '<article>',
    `<header>\n<p>Universal Language ${number}</p>\n<h1>${escapeHtml(card.card_name)}</h1>\n<p>${escapeHtml(code.keywords.join(' · '))}</p>\n</header>`,
    glance ? section(h2('Message at a glance'), paras(glance)) : '',
    section(h2('Universal Language'), paras(code.reading)),
    section(
      h2(`I Ching: Hexagram ${number}, ${iching.hexagram_name}`),
      h3('Combination'), paras(iching.combination),
      h3(`Upper trigram: ${card.iching.upper_trigram.name}`), paras(iching.upper_nature),
      h3(`Lower trigram: ${card.iching.lower_trigram.name}`), paras(iching.lower_nature),
      h3('The Reading'), paras(iching.reading),
      h3('The Image'), paras(iching.image_lines.join('\n\n')),
      h3('The Judgement'), paras(iching.judgement_lines.join('\n\n')),
      ...iching.lines.flatMap((line) => [h3(`Moving line ${line.line}`), paras(line.image), paras(line.reading)]),
    ),
    section(
      h2(`Gene Keys: ${keys.shadow_name}, ${keys.gift_name}, ${keys.siddhi_name}`),
      h3(named('Shadow', keys.shadow_name)), paras(keys.shadow),
      h3(named('Repressive', keys.repressive_name)), paras(keys.repressive),
      h3(named('Reactive', keys.reactive_name)), paras(keys.reactive),
      h3(named('Gift', keys.gift_name)), paras(keys.gift),
      h3(named('Siddhi', keys.siddhi_name)), paras(keys.siddhi),
      // The credit the live Gene Keys panel closes with.
      '<p>Gene Keys text and the Shadow–Gift–Siddhi spectrum draw on the work of Richard Rudd. <a href="https://genekeys.com">genekeys.com</a></p>',
    ),
    section(
      h2(`Human Design: Gate ${design.gate_number}, ${design.gate_keyword}`),
      paras(design.gate),
      h3(design.centre || 'Where it lives'), paras(design.centre_field),
      h3(design.channel_label.replace(/^the\s+/i, '') || 'What completes it'), paras(design.channel),
    ),
    section(
      h2('Body'),
      h3(named('Physiology', body.meta?.organ)), paras(body.physiology),
      h3(named('Amino Acid', body.meta?.amino_acid_name)), paras(body.amino_acid),
    ),
    section(h2('Relations'), paras(relations.unity_line), ...kin),
    section(
      `<p>${ART.eyebrow}</p>`,
      h2(ART.heading),
      `<figure>\n<img src="${escapeHtml(ulCardImageUrl(number, 700))}" alt="${escapeHtml(ulAltText(piece, number))}" width="700" height="700" loading="lazy" />\n<figcaption>${escapeHtml([card.card_name, facts].filter(Boolean).join(' · '))}</figcaption>\n</figure>`,
      `<p>${ART.lede}</p>`,
      list([
        `${link(artDesignHref(piece.id, number), ART.see.title)}: ${ART.see.detail}`,
        `${link(`/atlas?piece=${encodeURIComponent(piece.id)}`, ART.atlas.title)}: ${ART.atlas.detail}`,
        `${link(`/wall/${encodeURIComponent(piece.id)}`, ART.wall.title)}: ${ART.wall.detail}`,
      ]),
    ),
    related.length
      ? section(h2('From the library'), list(related.map((a) =>
        `${link(`/learn/${a.id.split('/').map(encodeURIComponent).join('/')}/`, a.title)}: ${escapeHtml(a.description)}`)))
      : '',
    `<nav>${link('/universal-language', 'All 64 cards')} · ${link('/the-systems', 'The systems')}</nav>`,
    '</article>',
  ].filter(Boolean).join('\n');
}

/** The deck as a list, for llms.txt: the deck page itself is drawn by code. */
export function renderDeckList(siteUrl: string): string {
  const cards = [...CARD_BY_NUMBER.values()].sort((a, b) => a.number - b.number);
  return [
    '## The 64 cards',
    '',
    'Each page carries the full reading and the way to the physical artwork.',
    '',
    ...cards.map((c) =>
      `- [${c.number}. ${c.card_name}](${siteUrl}${cardHref(c.number)}): Hexagram ${c.number}, ${c.iching.hexagram_name}. Gene Key ${c.number}: ${c.gene_keys.shadow}, ${c.gene_keys.gift}, ${c.gene_keys.siddhi}. Human Design gate ${c.human_design.gate}, ${c.human_design.keyword}.`),
    '',
  ].join('\n');
}
