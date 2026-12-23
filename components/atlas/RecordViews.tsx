import React from 'react';
import { Link } from 'react-router-dom';

export type RecordView = 'artworks' | 'ledger' | 'registry';

const VIEWS: Array<{ view: RecordView; label: string; to: string }> = [
  { view: 'artworks', label: 'the artworks', to: '/atlas?view=artworks' },
  { view: 'ledger', label: 'the ledger', to: '/atlas?view=ledger' },
  { view: 'registry', label: 'the registry', to: '/atlas/registry' },
];

/** One record, three readings, one switch. It sits in the same place on the
 *  Atlas and on the registry, so moving between the three never means finding
 *  a different control. The Atlas passes `onSelect` for the two it holds
 *  itself; everywhere else they are plain links. */
export default function RecordViews({ current, onSelect }: { current: RecordView; onSelect?: (view: 'artworks' | 'ledger') => void }) {
  const look = (view: RecordView) => `inline-flex min-h-11 items-center border-b font-display text-body leading-none transition-colors ${
    view === current ? 'border-bronze-600 text-ink' : 'border-line text-ink-muted hover:border-bronze-700 hover:text-link'
  }`;
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
      <span className="basis-full font-label text-label uppercase tracking-[0.16em] text-ink-muted sm:basis-auto">View as</span>
      {VIEWS.map(({ view, label, to }) => (
        onSelect && view !== 'registry'
          ? <button key={view} type="button" aria-pressed={view === current} onClick={() => onSelect(view)} className={look(view)}>{label}</button>
          : <Link key={view} to={to} aria-current={view === current ? 'page' : undefined} className={`${look(view)} no-underline`}>{label}</Link>
      ))}
    </div>
  );
}
