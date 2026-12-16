import { Link } from 'react-router-dom';
import HexagramGlyph from '../HexagramGlyph';
import { INDEX_BY_NUMBER } from '../../../data/oracleIndex';
import type { CastResult } from '../../../utils/ichingCasting';
import './throw-path.css';

/** When a card was reached from a throw with changing lines, the throw made two
    cards: where you are and where you're moving to. Most people open one and
    forget the other, so each card page keeps the pair in view and lets you
    cross to the other card. Nothing shows for a steady throw or a card opened
    any other way. */
export default function ThrowPath({ cardNumber, cast }: { cardNumber: number; cast: CastResult | undefined }) {
  if (!cast || !cast.changedNumber) return null;
  const here = INDEX_BY_NUMBER.get(cast.primaryNumber);
  const next = INDEX_BY_NUMBER.get(cast.changedNumber);
  if (!here || !next) return null;
  if (cardNumber !== here.number && cardNumber !== next.number) return null;
  const steps = [
    { card: here, label: 'Where you are' },
    { card: next, label: 'Where you’re moving to' },
  ];
  return (
    <nav className="throw-path" aria-label="Your throw">
      <p className="throw-path-title">From your throw</p>
      <ol>
        {steps.map(({ card, label }, i) => {
          const current = card.number === cardNumber;
          const body = <>
            <HexagramGlyph gate={card.number} width={22} />
            <span className="throw-path-text">
              <span className="throw-path-label">{label}</span>
              <span className="throw-path-name">{card.card_name}</span>
            </span>
          </>;
          return (
            <li key={card.number} className={current ? 'is-current' : undefined}>
              {i === 1 && <span className="throw-path-arrow" aria-hidden="true" />}
              {current
                ? <span className="throw-path-step" aria-current="page">{body}</span>
                : <Link className="throw-path-step" to={`/universal-language/${card.number}`} state={{ oracleCast: cast }}>{body}</Link>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
