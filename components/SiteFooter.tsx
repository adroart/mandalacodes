import React from 'react';

/**
 * The foot of every page: where to go from here.
 *
 * Before this, most pages simply stopped, and a phone visitor at the end of a
 * long one had to scroll back up to the menu. It knows nothing about the
 * router, like NavigationCore, so the app and the static /learn library render
 * the same one (the app passes react-router's Link, the library a plain anchor).
 *
 * It names the art plainly and once. No prices, no offers.
 */

type FooterLink = { to: string; label: string; /** Leaves the router: the library, a file, another site. */ plain?: boolean };

const GROUPS: Array<{ heading: string; links: FooterLink[] }> = [
  {
    heading: 'The oracle',
    links: [
      { to: '/universal-language?draw=1', label: 'Draw a card' },
      { to: '/profile', label: 'Your birth chart' },
      { to: '/the-systems', label: 'The Systems' },
      { to: '/learn/', label: 'Learn', plain: true },
    ],
  },
  {
    heading: 'The art',
    links: [
      { to: '/atlas', label: 'The Atlas' },
      { to: '/light-codes', label: 'Light Codes' },
      { to: '/wall', label: 'The intention wall' },
      { to: 'https://adrianrasmussen.com/creations', label: 'See all the artwork ↗', plain: true },
    ],
  },
  {
    heading: 'The project',
    links: [
      { to: '/about', label: 'About' },
      { to: '/artists/adrian-rasmussen', label: 'The artist' },
      { to: '/family', label: 'The family' },
      { to: 'mailto:hello@mandalacodes.com', label: 'Write to us', plain: true },
    ],
  },
];

const linkClass = 'inline-flex min-h-11 items-center font-reading text-body text-ink-soft no-underline hover:text-link sm:min-h-8 focus-visible:outline-2 focus-visible:outline-bronze-500';

const SiteFooter: React.FC<{ LinkComponent: React.ComponentType<any> }> = ({ LinkComponent }) => {
  const link = ({ to, label, plain }: FooterLink, className = linkClass) =>
    plain ? <a href={to} className={className}>{label}</a> : <LinkComponent to={to} className={className}>{label}</LinkComponent>;
  return (
    <footer data-site-footer className="border-t border-line bg-page-paper text-ink">
      <nav aria-label="Where to go from here" className="mx-auto grid max-w-5xl grid-cols-2 gap-x-6 gap-y-8 px-5 pb-8 pt-10 sm:grid-cols-3 sm:px-8">
        {GROUPS.map((group) => (
          <div key={group.heading}>
            <p className="m-0 mb-2 font-label text-label font-semibold uppercase tracking-[0.16em] text-ink-muted">{group.heading}</p>
            <ul className="m-0 list-none p-0">
              {group.links.map((item) => <li key={item.to} className="m-0">{link(item)}</li>)}
            </ul>
          </div>
        ))}
      </nav>
      <p className="mx-auto m-0 flex max-w-5xl flex-wrap items-center gap-x-5 px-5 pb-8 font-reading text-caption text-ink-muted sm:px-8">
        <span className="basis-full py-2 sm:basis-auto">Mandala Codes, by Adrian Rasmussen</span>
        {link({ to: '/privacy', label: 'Privacy' }, 'inline-flex min-h-11 items-center text-ink-muted no-underline hover:text-link')}
        {link({ to: '/terms', label: 'Terms' }, 'inline-flex min-h-11 items-center text-ink-muted no-underline hover:text-link')}
      </p>
    </footer>
  );
};

export default SiteFooter;
