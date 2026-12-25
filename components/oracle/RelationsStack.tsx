import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { OracleRelations } from '../../lib/oracle/types';
import { useProfile } from '../../lib/profile/context';
import { useAccount } from '../../lib/account/useAccount';
import { channelStatusFor, type ChannelStatus } from '../../lib/astrology/channels';
import { buildBars, type Bar } from '../../lib/oracle/relationBars';
import { POSITIONS_BY_KEY, POSITION_KEYS } from '../../data/profilePositions';
import type { ProfileKey } from '../../lib/astrology/types';
import { LAUNCH_FLAGS } from '../../launchFlags';
import './relations-stack.css';

interface Props {
  /** The card being read (1..64). */
  code: number;
  /** The card's Human Design gate, the same number on this deck. */
  gate: number;
  /** The compiled RELATIONS section of the card manuscript. */
  relations?: OracleRelations;
  /** The DESIGN section's "What completes it" prose, the channel's teaching. */
  channelProse?: string;
}

/** The short chart word for one gate: which positions carry it. */
function chartWordFor(matches: ProfileKey[]): string {
  if (matches.length === 0) return 'Not in profile';
  if (matches.length === 1) return `In your profile, your ${POSITIONS_BY_KEY[matches[0]].label}`;
  return `In your profile, ${matches.length} times`;
}

function channelWord(s: ChannelStatus | undefined, gate: number): string {
  if (!s) return '';
  switch (s.status) {
    case 'defined': return `Defined in your profile: you carry gate ${gate} and gate ${s.partner}`;
    case 'gate-only': return `You carry gate ${gate}; gate ${s.partner} completes it`;
    case 'partner-only': return `You carry gate ${s.partner}; gate ${gate} completes it`;
    default: return 'Neither gate in your profile';
  }
}

/** The folded bar has room for a few words: keep the verdict, drop the where. */
function shortLine(line: string): string {
  if (line.startsWith('Defined')) return 'Defined in your profile';
  if (line.startsWith('In your profile')) return 'In your profile';
  if (line.startsWith('You carry')) return line.split(';')[0];
  if (line.startsWith('Neither')) return 'Not in profile';
  return line;
}

/**
 * The Relations panel's body: the card's kin as a stack of bars in two
 * families. "In the deck" holds the kin that are cards (pair, inverse,
 * partner, the channel's other gate, the codon ring); "Gathered around it"
 * holds the lore (tarot, immortals, sky and letter). One bar is open at a
 * time; the rest fold to a line that still names the kin and, for a reader
 * with a chart, says whether the chart carries it. Every kin card links to
 * its own page.
 */
const RelationsStack: React.FC<Props> = ({ code, gate, relations, channelProse }) => {
  const { profile } = useProfile();
  const { available } = useAccount();
  const chartOn = LAUNCH_FLAGS.hologeneticProfile && available;
  const hasChart = chartOn && !!profile;

  const bars = useMemo(() => buildBars(code, gate, relations, channelProse), [code, gate, relations, channelProse]);
  // Null until the reader chooses, and null means the first bar. The
  // relations arrive a beat after the channel table, so the bars grow after
  // mount and a choice fixed at mount would pin the wrong one.
  const [openKey, setOpenKey] = useState<string | null>(null);
  const openIdx = Math.max(0, bars.findIndex((b) => b.key === openKey));

  // Which positions of the chart carry each gate. Empty when there is no chart.
  const positionsByGate = useMemo(() => {
    const map = new Map<number, ProfileKey[]>();
    if (!hasChart || !profile) return map;
    for (const key of POSITION_KEYS) {
      const gl = profile.computed[key];
      if (!gl) continue;
      const list = map.get(gl.gate) ?? [];
      list.push(key);
      map.set(gl.gate, list);
    }
    return map;
  }, [hasChart, profile]);
  const channelStatuses = useMemo(
    () => (hasChart && profile ? channelStatusFor(profile.computed, gate) : []),
    [hasChart, profile, gate],
  );

  const inChart = (g?: number): boolean => g != null && (positionsByGate.get(g)?.length ?? 0) > 0;
  const chartLine = (b: Bar): string => {
    if (!hasChart) return '';
    if (b.channel) return channelWord(channelStatuses.find((s) => s.partner === b.channel!.partner), gate);
    if (b.members) {
      const n = b.members.filter((m) => inChart(m.code)).length + (inChart(code) ? 1 : 0);
      return `${n} of ${b.members.length + 1} in your profile`;
    }
    if (b.gate != null) return chartWordFor(positionsByGate.get(b.gate) ?? []);
    return '';
  };
  const lit = (b: Bar): boolean => {
    if (!hasChart) return false;
    if (b.channel) return channelStatuses.find((s) => s.partner === b.channel!.partner)?.status === 'defined';
    if (b.members) return b.members.some((m) => inChart(m.code));
    return inChart(b.gate);
  };

  // The header count: every kin gate in the deck family, once each.
  const deckGates = Array.from(new Set(bars.flatMap((b) => (b.members ? b.members.map((m) => m.code) : b.gate != null ? [b.gate] : []))));
  const carried = deckGates.filter((g) => inChart(g)).length;

  if (bars.length === 0) return null;
  const deckBars = bars.filter((b) => b.group === 'deck');
  const aroundBars = bars.filter((b) => b.group === 'around');

  const renderBar = (b: Bar) => {
    const i = bars.indexOf(b);
    const open = i === openIdx;
    const next = bars[i + 1];
    const line = chartLine(b);
    if (!open) {
      return (
        <button
          key={b.key}
          type="button"
          className={`ul-rs-bar${lit(b) ? ' is-lit' : ''}`}
          data-bar={b.key}
          data-open="false"
          onClick={() => setOpenKey(b.key)}
        >
          <span className="ul-rs-bar__text">
            <span className="ul-rs-bar__label">{b.label}</span>
            <span className="ul-rs-bar__kin">{b.kin}</span>
          </span>
          {line ? <span className={`ul-rs-bar__chart${lit(b) ? ' is-lit' : ''}`}>{shortLine(line)}</span> : null}
        </button>
      );
    }
    return (
      <div key={b.key} className={`ul-rs-open${lit(b) ? ' is-lit' : ''}`} data-bar={b.key} data-open="true">
        <p className="ul-rs-open__bond">{b.bond} · {i + 1} of {bars.length}</p>
        <p className="ul-rs-open__kin">
          {b.code != null ? <Link to={`/universal-language/${b.code}`}>{b.kin}</Link> : b.kin}
        </p>
        {b.detail ? <p className="ul-rs-open__detail">{b.detail}</p> : null}
        {line ? <p className={`ul-rs-open__chart${lit(b) ? ' is-lit' : ''}`} data-chart-line>{line}</p> : null}
        {b.paras.map((p, k) => (
          <p key={k} className="ul-rs-open__para">{p}</p>
        ))}
        {b.members ? (
          <div className="ul-rs-members">
            {b.members.map((m) => {
              const on = inChart(m.code);
              return (
                <Link key={m.code} to={`/universal-language/${m.code}`} className={`ul-rs-member${on ? ' is-lit' : ''}`} data-member={m.code}>
                  <span className="ul-rs-member__text">
                    <span className="ul-rs-member__name">{m.name}</span>
                    <span className="ul-rs-member__code">Code {m.code}</span>
                  </span>
                  {hasChart ? <span className={`ul-rs-member__chart${on ? ' is-lit' : ''}`}>{on ? 'In your profile' : 'Not in profile'}</span> : null}
                  <span className="ul-rs-member__open">Open</span>
                </Link>
              );
            })}
          </div>
        ) : null}
        <div className="ul-rs-actions">
          {b.code != null ? (
            <Link to={`/universal-language/${b.code}`} className="ul-rs-btn is-primary">Open the card</Link>
          ) : b.group === 'around' ? (
            <Link to="/the-systems" className="ul-rs-btn is-primary">The traditions</Link>
          ) : null}
          {next ? (
            <button type="button" className="ul-rs-btn" onClick={() => setOpenKey(next.key)} data-next>
              Next: {next.label}
            </button>
          ) : null}
        </div>
      </div>
    );
  };

  const chartLink = !chartOn ? null : hasChart
    ? <Link to="/profile" className="ul-rs-group__link" data-chart-summary>{carried} of {deckGates.length} in your profile</Link>
    : <Link to="/profile" className="ul-rs-group__link" data-chart-summary>Add your profile</Link>;

  return (
    <div className="ul-rs" data-relations-stack>
      <div className="ul-rs-group__head">
        <p className="ul-rs-group__label">In the deck</p>
        {chartLink}
      </div>
      <div className="ul-rs-stack">{deckBars.map(renderBar)}</div>
      {aroundBars.length ? (
        <>
          <div className="ul-rs-group__head">
            <p className="ul-rs-group__label">Gathered around it</p>
            <Link to="/the-systems" className="ul-rs-group__link">The traditions</Link>
          </div>
          <div className="ul-rs-stack">{aroundBars.map(renderBar)}</div>
        </>
      ) : null}
    </div>
  );
};

export default RelationsStack;
