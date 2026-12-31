import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ichingYear, yearsEnergy } from '../../lib/astrology/today';
import { INDEX_BY_NUMBER as CARD_BY_NUMBER } from '../../data/oracleIndex';
import { ulCardImageUrl } from '../../utils/universalLanguage';
import './ul-energy-panel.css';

/**
 * The year's card in one tradition, named on the panel. The I Ching sign
 * changes every year; the Human Design year opens on Gate 41, line 1, every
 * time, because it begins when the Sun reaches that gate (around January 22).
 */
const YearEnergyPanel: React.FC<{ system: 'I Ching' | 'Human Design'; now?: Date }> = ({ system, now }) => {
  const { number, year, card, thumb, place } = useMemo(() => {
    const sign = ichingYear(now);
    const design = yearsEnergy(now);
    const { number, year } = system === 'I Ching'
      ? { number: sign.sign, year: sign.year }
      : { number: design.gate, year: design.year };
    const card = CARD_BY_NUMBER.get(number) ?? null;
    const place = system === 'I Ching'
      ? `${number}${card ? `, ${card.iching.hexagram_name}` : ''}`
      : `Gate ${number}, line ${design.line}`;
    return { number, year, card, thumb: ulCardImageUrl(number, 80), place };
  }, [system, now]);

  return (
    <Link
      to={`/universal-language/${number}`}
      className="ul-energy-panel"
      aria-label={`The year ${year} in ${system}: ${place}${card ? `, ${card.card_name}` : ''}`}
    >
      <div className="ul-energy-panel__label">The Year {year}</div>
      {thumb && (
        <img
          src={thumb}
          alt=""
          aria-hidden="true"
          className="ul-energy-panel__thumb"
          loading="lazy"
          crossOrigin="anonymous"
        />
      )}
      <div className="ul-energy-panel__body">
        <div className="ul-energy-panel__title">
          {card ? card.card_name : place}
        </div>
        <div className="ul-energy-panel__meta">
          {system} · {place}
        </div>
      </div>
    </Link>
  );
};

export default YearEnergyPanel;
