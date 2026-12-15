import React from 'react';
import type { PieceLight } from '../../lib/atlas/pieceLight';

/** A quiet "Light" line: the look's name and a row of plain colour squares. */
const PieceLightLine: React.FC<{
  light: PieceLight;
  /** Shown on a holder's own view when the light is kept off the public record. */
  note?: string;
  className?: string;
}> = ({ light, note, className = '' }) => (
  <div className={className} data-testid="piece-light">
    <p className="font-label text-[11px] uppercase tracking-[0.18em] text-ink-muted mb-1">Light</p>
    <p className="font-reading text-lg text-ink leading-snug flex flex-wrap items-center gap-x-3 gap-y-1">
      <span>{light.name}</span>
      {light.colors.length > 0 && (
        <span className="inline-flex gap-1" aria-hidden>
          {light.colors.map((color, i) => (
            <span
              key={`${color}-${i}`}
              className="inline-block w-3 h-3 border border-line"
              style={{ backgroundColor: color }}
            />
          ))}
        </span>
      )}
    </p>
    {note && <p className="font-reading text-sm text-ink-muted leading-snug mt-1">{note}</p>}
  </div>
);

export default PieceLightLine;
