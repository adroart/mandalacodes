import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import './card-folds.css';

/* One calm card (Adrian, 2027-01-01): the artwork, the message, then seven names
   that open. Every word of the reading stays on the page; each part is closed
   until someone wants it, and one is open at a time.

   The chapters are generated markup that must not be edited, so each name is
   placed just before its own chapter and opens or closes it from here. */

export interface Fold { id: string; name: string; hint: string }
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrollerOf = (el: Element | null) => el?.closest<HTMLElement>('[data-scroll]') ?? null;

function Row({ fold, open, onToggle, children }: { fold: Fold; open: boolean; onToggle: () => void; children?: React.ReactNode }) {
  return <>
    <h2 className="card-fold" data-fold-row={fold.id} data-open={open}>
      <button type="button" aria-expanded={open} onClick={onToggle}>
        <span className="card-fold__words"><span className="card-fold__name">{fold.name}</span>{fold.hint && <span className="card-fold__hint">{fold.hint}</span>}</span>
        <span className="card-fold__mark" aria-hidden="true" />
      </button>
    </h2>
    {open && children}
  </>;
}

/** `chapters` name the sections already on the page; `artwork` is the last one and brings its own content. */
export default function CardFolds({ chapters, keynotes, artwork, artworkHint }: { chapters: Fold[]; keynotes: string[]; artwork: React.ReactNode; artworkHint: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [hosts, setHosts] = useState<Record<string, HTMLElement>>({});
  const [open, setOpen] = useState<string | null>(null);
  const openNow = useRef(open);
  openNow.current = open;
  const ids = chapters.map(c => c.id).join(' ');

  const sections = useCallback(() => {
    const shell = root.current?.closest('.card-reading');
    return ids.split(' ').flatMap(id => {
      const section = shell?.querySelector<HTMLElement>(`section[data-chapter="${id}"]`);
      return section ? [[id, section] as const] : [];
    });
  }, [ids]);

  useLayoutEffect(() => {
    const made: Record<string, HTMLElement> = {};
    for (const [id, section] of sections()) {
      const host = document.createElement('div');
      host.className = 'card-fold-host';
      section.before(host);
      made[id] = host;
    }
    setHosts(made);
    // A card opened from another card starts at its own beginning, not where the last one was left.
    const scroller = scrollerOf(root.current);
    if (scroller) scroller.scrollTop = 0;
    return () => Object.values(made).forEach(host => host.remove());
  }, [sections]);

  useLayoutEffect(() => {
    for (const [id, section] of sections()) section.dataset.fold = id === open ? 'open' : 'closed';
  }, [open, sections]);

  const show = useCallback((id: string, next: string | null) => {
    const row = () => root.current?.closest('.card-reading')?.querySelector<HTMLElement>(`[data-fold-row="${id}"]`);
    const scroller = scrollerOf(root.current);
    const before = row()?.getBoundingClientRect().top ?? 0;
    flushSync(() => setOpen(next));
    const now = row();
    if (!scroller || !now) return;
    // An open name sticks to the top, which hides where it really sits, so it is measured unstuck.
    const host = now.closest<HTMLElement>('.card-fold-host') ?? now;
    host.style.position = 'static';
    // Closing the part above moves everything up. Hold this name still under the finger first,
    // then bring what was opened to the top.
    scroller.scrollTop += now.getBoundingClientRect().top - before;
    const top = scroller.scrollTop + host.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    host.style.position = '';
    if (next || top < scroller.scrollTop) scroller.scrollTo({ top, behavior: calm() ? 'auto' : 'smooth' });
  }, []);

  // Links that used to jump down the long page ("#iching", the hexagram beside the artwork) open that part.
  useEffect(() => {
    const shell = root.current?.closest<HTMLElement>('.card-reading');
    if (!shell) return;
    const known = [...ids.split(' '), 'artwork'];
    const onClick = (event: MouseEvent) => {
      const jump = (event.target as Element).closest?.('[data-jump], [data-nav]');
      const id = jump?.getAttribute('data-jump') ?? jump?.getAttribute('data-nav');
      if (!id || !known.includes(id)) return;
      event.preventDefault();
      event.stopPropagation();
      show(id, id);
    };
    shell.addEventListener('click', onClick, true);
    const asked = window.location.hash.slice(1);
    if (known.includes(asked)) show(asked, asked);
    return () => shell.removeEventListener('click', onClick, true);
  }, [ids, show]);

  const toggle = (id: string) => show(id, openNow.current === id ? null : id);
  return <div ref={root} className="card-folds-end">
    {chapters.map(fold => hosts[fold.id] && createPortal(
      <Row fold={fold} open={open === fold.id} onToggle={() => toggle(fold.id)}>
        {fold.id === 'ul' && keynotes.length > 0 && <p className="card-fold__keynotes">{keynotes.map((word, i) => <React.Fragment key={word}><span>{word}{i < keynotes.length - 1 && ' ·'}</span> </React.Fragment>)}</p>}
      </Row>, hosts[fold.id], fold.id))}
    {artwork && <div className="card-fold-host">
      <Row fold={{ id: 'artwork', name: 'The artwork', hint: artworkHint }} open={open === 'artwork'} onToggle={() => toggle('artwork')} />
    </div>}
    <div hidden={open !== 'artwork'}>{artwork}</div>
  </div>;
}
