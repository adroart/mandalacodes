import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CastResult } from '../../../utils/ichingCasting';
import ThrowPath from './ThrowPath';
import './line-first.css';

/* The line that moved, first (Adrian, 2027-01-01). When a throw has moving lines,
   they are the part of the card that answers the question asked, so their own
   text is the first thing read after the card opens, before the artwork on a
   phone. The words are the card's, unchanged. */

const list = (words: (string | number)[]) => words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

interface Props { cardNumber: number; cast: CastResult; lines: { n: number; image: string; text: string }[] }

export default function LineFirst({ cardNumber, cast, lines }: Props) {
  const marker = useRef<HTMLSpanElement>(null);
  const section = useRef<HTMLElement>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const scroller = marker.current?.closest<HTMLElement>('[data-scroll]');
    if (!scroller) return;
    const made = document.createElement('div');
    made.className = 'line-first-host';
    scroller.prepend(made);
    setHost(made);
    return () => made.remove();
  }, []);
  const moving = cast.movingPositions;
  const toCard = () => {
    const scroller = section.current?.closest<HTMLElement>('[data-scroll]');
    scroller?.scrollTo({ top: section.current!.parentElement!.offsetHeight, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  return <>
    <span ref={marker} hidden />
    {host && createPortal(
      <section ref={section} className="line-first" aria-labelledby="line-first-heading">
        <div className="line-first__glyph" aria-hidden="true">
          {[5, 4, 3, 2, 1, 0].map(i => <span key={i} data-yin={!cast.lines[i].yang} data-moving={cast.lines[i].moving} />)}
        </div>
        <h2 id="line-first-heading">{moving.length === 6 ? 'All six lines are changing' : moving.length > 1 ? `Lines ${list(moving)} are changing` : `Line ${moving[0]} is changing`}</h2>
        {/* What the six lines are, for someone who has never met them (Adrian, 2027-01-02). */}
        <p className="line-first__why">Your six throws made this hexagram, from the bottom up. {moving.length === 1
          ? `Line ${moving[0]} came up all ${cast.lines[moving[0] - 1].yang ? 'heads' : 'tails'}, so it is changing, and its message comes first.`
          : 'The gold lines came up all heads or all tails, so they are changing, and their messages come first.'}</p>
        {/* Each line: its name, what it says to you now, then one short sentence from the I Ching. Nothing
            sits to the left of the text (Adrian, 2027-01-01). The whole old line and what it means will open
            from that sentence once those words are written. */}
        <div className="line-first__words">
          {moving.map(n => {
            const line = lines.find(item => item.n === n);
            return <div key={n}>
              {moving.length > 1 && <h3>Line {n}</h3>}
              {line?.text && <p>{line.text}</p>}
              {line?.image && <p className="line-first__old"><span>From the I Ching</span> {sentence(line.image)}</p>}
            </div>;
          })}
        </div>
        <ThrowPath cardNumber={cardNumber} cast={cast} />
        <button type="button" className="line-first__on" onClick={toCard}>Read your card</button>
      </section>, host)}
  </>;
}
