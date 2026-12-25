/**
 * The words of the Systems page as plain HTML, for readers that never run the
 * page's code. They are rendered from the live page's own component, so the two
 * cannot differ. The styling classes come off: scripts/prerender-cards.ts gives
 * these words the same plain style as the card pages.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import OracleSystems from '../components/OracleSystems';

export function renderSystemsBody(): string {
  return renderToStaticMarkup(
    createElement(StaticRouter, { location: '/the-systems' }, createElement(OracleSystems)),
  ).replace(/ class="[^"]*"/g, '');
}

export function systemsSchema(siteUrl: string, name: string, description: string) {
  const url = `${siteUrl}/the-systems`;
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': `${url}#webpage`,
    name,
    url,
    description,
    isPartOf: { '@id': `${siteUrl}/#website` },
    creator: { '@type': 'Person', name: 'Adrian Rasmussen' },
    about: ['I Ching', 'Gene Keys', 'Human Design'].map((system) => ({ '@type': 'Thing', name: system })),
  };
}
