import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Artwork } from '../../data/mockData';
import { artDesignHref } from '../../lib/atlas/artSite';
import { todaysEnergy, yearsEnergy } from '../../lib/astrology/today';
import { JOURNAL_KEY } from '../../src/mobile/journal/store';
import { ulCardArtFloatsFree } from '../../utils/universalLanguage';
import './artwork-path.css';

/* After the reading, the way from the card to the artwork it is.

   The oracle is free, and it is how people meet the art (Adrian, 2026-12-15):
   every card is a physical artwork, a person can live with the one they feel
   connected to, and a piece that is theirs is anchored on the grid with their
   intention. None of that may stand between a person and their reading, so it
   waits here, under the last line, and says it once. Three steps in order:
   see the artwork, find its light on the Atlas, place an intention. */

const sentence = (text: string) => text ? text.charAt(0).toUpperCase() + text.slice(1).toLowerCase() : text;

interface Props {
  cardNumber: number;
  cardName: string;
  piece: Artwork | null;
  imageUrl: string;
  palette: 'daybook' | 'nightfall';
  /** The journal entry of the reading that led here, when there was one. */
  currentEntryId?: string;
}

type JournalDoc = { entries?: { id?: string; cardNumber?: number; createdAt?: number; question?: string }[] } | null;
function readJournal(): JournalDoc {
  try { return JSON.parse(window.localStorage.getItem(JOURNAL_KEY) ?? 'null') as JournalDoc; }
  catch { return null; }
}

export default function ArtworkPath({ cardNumber, cardName, piece, imageUrl, palette, currentEntryId }: Props) {
  // The question asked before this reading, if one was. It travels with the
  // third step so it can be left with the piece; the wall only fills its box.
  const [question, setQuestion] = useState('');
  useEffect(() => {
    const entry = currentEntryId ? readJournal()?.entries?.find(item => item.id === currentEntryId) : undefined;
    setQuestion(typeof entry?.question === 'string' ? entry.question.trim() : '');
  }, [currentEntryId]);
  if (!piece) return null;
  const facts = [piece.material && sentence(piece.material), piece.dimensions].filter(Boolean).join(' · ');
  return (
    <section className="eb-reading artwork-path" data-palette={palette} aria-labelledby="artwork-path-heading">
      <div className="artwork-path__inner">
        <p className="artwork-path__eyebrow">The artwork</p>
        <h2 id="artwork-path-heading">This card is a real piece of art</h2>
        <figure className="artwork-path__figure">
          <img
            src={imageUrl}
            alt={`${cardName}, the artwork behind card ${cardNumber}.`}
            loading="lazy"
            className={ulCardArtFloatsFree(cardNumber) ? undefined : 'is-framed'}
          />
          <figcaption>
            <strong>{cardName}</strong>
            {facts && <span>{facts}</span>}
          </figcaption>
        </figure>
        <p className="artwork-path__lede">
          Each of the sixty-four cards is a physical artwork by Adrian Rasmussen. If this one stays with you, it can live with you.
        </p>
        <ol className="artwork-path__steps">
          <li>
            <a className="artwork-path__step is-primary" href={artDesignHref(piece.id, cardNumber)} target="_blank" rel="noopener noreferrer">
              <span className="artwork-path__count" aria-hidden="true">1</span>
              <span className="artwork-path__words"><strong>See the artwork</strong><span>Photographs, sizes and how to make it yours, on adrianrasmussen.com</span></span>
              <span className="artwork-path__go" aria-hidden="true">↗</span>
            </a>
          </li>
          <li>
            <Link className="artwork-path__step" to={`/piece/${piece.id}`}>
              <span className="artwork-path__count" aria-hidden="true">2</span>
              <span className="artwork-path__words"><strong>Find its light on the Atlas</strong><span>Every piece has its place on the globe</span></span>
              <span className="artwork-path__go" aria-hidden="true">→</span>
            </Link>
          </li>
          <li>
            <Link className="artwork-path__step" to={`/wall/${piece.id}`} state={question ? { intention: question } : undefined}>
              <span className="artwork-path__count" aria-hidden="true">3</span>
              <span className="artwork-path__words"><strong>Place your intention</strong><span>{question ? 'Leave the question you asked with this piece, on its wall. A piece that is yours is anchored on the grid and holds what you ask of it' : 'A piece that is yours is anchored on the grid and holds what you ask of it. Anyone can leave an intention on its wall'}</span></span>
              <span className="artwork-path__go" aria-hidden="true">→</span>
            </Link>
          </li>
        </ol>
      </div>
    </section>
  );
}

/* What this card is to you right now, said in a word each: today's card, this
   year's, one you have drawn before. Your chart placement has its own box
   beside these (YourPositionCallout). Nothing shows when none apply. */
export function CardMoments({ cardNumber, currentEntryId }: { cardNumber: number; currentEntryId?: string }) {
  const [drawn, setDrawn] = useState<number | null>(null);
  useEffect(() => {
    setDrawn(null);
    const earlier = (readJournal()?.entries ?? [])
      .filter(entry => entry.cardNumber === cardNumber && entry.id !== currentEntryId && typeof entry.createdAt === 'number')
      .map(entry => entry.createdAt as number);
    if (earlier.length) setDrawn(Math.max(...earlier));
  }, [cardNumber, currentEntryId]);
  const today = todaysEnergy().gate === cardNumber;
  const year = yearsEnergy().gate === cardNumber;
  if (!today && !year && drawn === null) return null;
  const when = drawn === null ? '' : new Date(drawn).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  return (
    <p className="card-moments">
      {today && <span>Today&rsquo;s card</span>}
      {year && <span>This year&rsquo;s card</span>}
      {drawn !== null && (import.meta.env.VITE_ORACLE_APP === 'true'
        ? <Link to="/journal">You drew this on {when}</Link>
        : <span>You drew this on {when}</span>)}
    </p>
  );
}

/* The card's own place in each of the three systems. Explore opens at that
   system and says where this card sits in it. One quiet line under the artwork. */
export function CardInSystems({ cardNumber, palette }: { cardNumber: number; palette: 'daybook' | 'nightfall' }) {
  const systems = [['iching', 'I Ching'], ['genekeys', 'Gene Keys'], ['humandesign', 'Human Design']] as const;
  return (
    <nav className="eb-reading card-systems" data-palette={palette} aria-label="This card in the three systems">
      <span>This card in</span>
      {systems.map(([id, label]) => <Link key={id} to={`/the-systems?card=${cardNumber}#${id}`}>{label}</Link>)}
    </nav>
  );
}
