/**
 * City-list HUD — the panel a multi-piece city opens into (Phase 2A).
 *
 * When several pieces rest in one city, the globe draws a single numbered
 * marker; tapping it opens this list in the HUD slot instead of a single
 * piece's card. It borrows PieceHUD's instrument shell (corner brackets, the
 * bronze-on-near-black gradient) so the two read as one instrument in two
 * states. Each row identifies a piece by title and status ("kept" / "waiting" /
 * "seeking"), and only when the city holds more than one kind; choosing one hands off to the normal PieceHUD, and that card's
 * "back" affordance returns here.
 */

import React, { useMemo, useState } from 'react';
import { ATLAS_GOLD } from './stageColors';

const BRONZE = ATLAS_GOLD;
const PARCHMENT = '#f6f1e8';
const QUIET = 'rgba(196,170,124,0.85)';

export interface CityMember {
  key: string;
  title: string;
  series?: string;
  status: 'placed' | 'unawakened' | 'seeking' | 'origin';
  claimOrdinal?: number;
}

export interface CityListHUDProps {
  cityLabel: string;
  members: readonly CityMember[];
  onSelectMember: (key: string) => void;
  onRelease: () => void;
  /** Hosted in the phone half-sheet, which owns the scroll. */
  inSheet?: boolean;
}

/* The voice for a piece's state, kept to Adrian's register: a placed-and-
   claimed piece is "kept", one with no caretaker yet is "waiting", an unplaced
   one is still "seeking". */
function statusWord(status: CityMember['status']): string {
  return status === 'placed' ? 'kept' : status === 'unawakened' ? 'waiting' : 'seeking';
}

const CityListHUD: React.FC<CityListHUDProps> = ({
  cityLabel,
  members,
  onSelectMember,
  onRelease,
  inSheet = false,
}) => {
  /* When every piece here stands the same way, the heading says it once. Bali
     holds every work without a caretaker, and the list used to repeat the same
     word beside each of them. */
  const allWaiting = members.every((m) => m.status === 'unawakened');
  const mixed = new Set(members.map((m) => m.status)).size > 1;
  const long = members.length > 20;
  const [find, setFind] = useState('');
  const groups = useMemo(() => {
    const term = find.trim().toLowerCase();
    const bySeries = new Map<string, CityMember[]>();
    for (const m of members) {
      if (term && !m.title.toLowerCase().includes(term)) continue;
      const name = m.series ?? 'Other works';
      bySeries.set(name, [...(bySeries.get(name) ?? []), m]);
    }
    return Array.from(bySeries).sort((a, b) => b[1].length - a[1].length);
  }, [members, find]);

  const scrollCap = inSheet
    ? 'h-full'
    : 'max-h-[calc(100svh-var(--nav-height)-7rem)] overflow-y-auto';

  const Label: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <p
      className="font-label text-label uppercase tracking-[0.12em] leading-snug mb-1.5 pr-16"
      style={{ color: 'rgba(196,170,124,0.65)' }}
    >
      {children}
    </p>
  );

  return (
    <div
      className="relative [color-scheme:dark]"
      style={{
        background:
          'linear-gradient(160deg, rgba(20,16,12,0.94) 0%, rgba(11,9,7,0.97) 100%)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: `1px solid rgba(196,170,124,0.18)`,
        boxShadow: '0 24px 70px -16px rgba(0,0,0,0.85)',
      }}
    >
      {/* Corner brackets — the instrument signature, shared with PieceHUD. */}
      {(['tl', 'tr', 'bl', 'br'] as const).map((c) => (
        <span
          key={c}
          aria-hidden
          className="pointer-events-none absolute h-3.5 w-3.5"
          style={{
            top: c[0] === 't' ? 8 : undefined,
            bottom: c[0] === 'b' ? 8 : undefined,
            left: c[1] === 'l' ? 8 : undefined,
            right: c[1] === 'r' ? 8 : undefined,
            borderTop: c[0] === 't' ? `1px solid ${BRONZE}99` : undefined,
            borderBottom: c[0] === 'b' ? `1px solid ${BRONZE}99` : undefined,
            borderLeft: c[1] === 'l' ? `1px solid ${BRONZE}99` : undefined,
            borderRight: c[1] === 'r' ? `1px solid ${BRONZE}99` : undefined,
          }}
        />
      ))}

      <div className={`p-5 sm:p-6 ${scrollCap}`}>
        <Label>
          {members.length} {members.length === 1 ? 'piece rests here' : 'pieces rest here'}{allWaiting ? ', each waiting for its caretaker' : ''}
        </Label>

        {/* City name */}
        <h3
          className="font-display text-2xl sm:text-[1.7rem] font-semibold leading-tight"
          style={{ color: PARCHMENT }}
        >
          {cityLabel}
        </h3>

        <div
          className="my-3 h-px w-full"
          style={{ backgroundColor: 'rgba(196,170,124,0.14)' }}
        />

        {long && (
          <input
            type="search"
            value={find}
            onChange={(e) => setFind(e.target.value)}
            placeholder="Find a piece by name"
            aria-label="Find a piece by name"
            style={{ color: PARCHMENT }}
            className="mb-4 h-11 w-full border-b border-bronze-400/40 bg-transparent font-reading text-base placeholder:text-wood-400 focus:border-bronze-300 focus:outline-none"
          />
        )}

        {/* The pieces under their series, each a row. */}
        {groups.map(([series, rows]) => (
          <section key={series} className="mb-5 last:mb-0">
            {long && <h4 className="mb-1 font-label text-label uppercase tracking-[0.16em]" style={{ color: QUIET }}>{series}</h4>}
            <ul>
              {rows.map((m) => (
                <li key={m.key}>
                  <button
                    type="button"
                    onClick={() => onSelectMember(m.key)}
                    className="group flex min-h-11 w-full items-center text-left"
                  >
                    <span
                      className="font-reading text-lg leading-snug transition-colors group-hover:text-bronze-300"
                      style={{ color: PARCHMENT }}
                    >
                      {m.title.replace(/\s*-\s*\d+\s*$/, '')}
                    </span>
                    {mixed && (
                      <span
                        className="ml-2 font-label text-label uppercase tracking-[0.18em]"
                        style={{ color: QUIET }}
                      >
                        · {statusWord(m.status)}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {groups.length === 0 && (
          <p className="font-reading text-base" style={{ color: QUIET }}>No piece here by that name.</p>
        )}
      </div>

      {/* Return: close the whole city. */}
      <button
        type="button"
        onClick={onRelease}
        className="absolute top-2.5 right-2.5 font-label text-label uppercase tracking-[0.2em] text-ink-faint hover:text-bronze-300 transition-colors px-2 py-1"
      >
        return
      </button>
    </div>
  );
};

export default CityListHUD;
