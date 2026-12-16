import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PROFILE_POSITIONS,
  PROFILE_CHANNELS,
  POSITIONS_BY_KEY,
  SEQUENCE_LABEL,
} from '../../data/profilePositions';
import type {
  HologeneticProfile,
  ProfileKey,
  ProfileSequence,
} from '../../lib/astrology/types';
import { CARD_BY_NUMBER } from '../../data/oracleData';
import { hexagramLineBooleans } from './HexagramGlyph';
import { ulCardImageUrl } from '../../utils/universalLanguage';

interface Props {
  profile: HologeneticProfile;
}

/** Per-sequence ink. The three families keep their Gene Keys colour (green
 *  Activation, red Venus, blue Pearl) only as a quiet tint in a ring or a
 *  line: the chart is drawn in the site's own bronze and paper, never as
 *  filled colour (Adrian, 2026-12-16: strong colour "looks trashy" here).
 *  The tints are defined once, as --pg-* in this file's stylesheet. */
const SEQUENCE_INK: Record<ProfileSequence, string> = {
  activation: 'var(--pg-activation)',
  venus: 'var(--pg-venus)',
  pearl: 'var(--pg-pearl)',
};

/** What each sequence is about, in one plain line, for a first-time reader. */
const SEQUENCE_ABOUT: Record<ProfileSequence, string> = {
  activation: 'What you are here to do.',
  venus: 'How you love and relate.',
  pearl: 'How you prosper and serve.',
};

/** The short name on each sequence's cell. */
const SEQUENCE_SHORT: Record<ProfileSequence, string> = {
  activation: 'Activation',
  venus: 'Venus',
  pearl: 'Pearl',
};

const VIEW = 720;     // square viewBox base
const NATIVE_BUILD = import.meta.env.VITE_ORACLE_APP === 'true';
/** Phone widths get the same large, tightly framed chart the Oracle app uses. */
const PHONE_QUERY = '(max-width: 560px)';

type Filter = ProfileSequence | 'all';

const ProfileGraph: React.FC<Props> = ({ profile }) => {
  const navigate = useNavigate();
  const [phone, setPhone] = useState(() => {
    try { return window.matchMedia(PHONE_QUERY).matches; } catch { return false; }
  });
  useEffect(() => {
    let mq: MediaQueryList;
    try { mq = window.matchMedia(PHONE_QUERY); } catch { return; }
    const sync = () => setPhone(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  const NATIVE = NATIVE_BUILD || phone;
  const R = NATIVE ? 32 : 34;         // orb radius in viewBox units
  // selected = the pinned sphere whose card is open (click). hovered = a
  // transient highlight (mouse/keyboard). filter = which sequence is focused.
  const [selected, setSelected] = useState<ProfileKey | null>(null);
  const [hovered, setHovered] = useState<ProfileKey | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const wrapRef = useRef<HTMLDivElement>(null);

  // ── Zoom + pan ──────────────────────────────────────────────────────
  // The chart now renders at every width (scaled to fit), so when it shrinks
  // on a phone we let the visitor pinch to zoom and drag to pan around it.
  // Pure pointer math, no library: a {scale, x, y} transform on a wrapper.
  const MIN_Z = 1, MAX_Z = 4;
  const [zoom, setZoom] = useState({ s: 1, x: 0, y: 0 });
  const viewportRef = useRef<HTMLDivElement>(null);
  // Active pointers (for pinch) and the last single-pointer position (for pan).
  const ptrs = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStart = useRef<{ dist: number; s: number; cx: number; cy: number } | null>(null);
  const panStart = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const didDrag = useRef(false);

  const clampZoom = (z: { s: number; x: number; y: number }) => {
    const s = Math.min(MAX_Z, Math.max(MIN_Z, z.s));
    const vp = viewportRef.current;
    if (!vp || s <= 1) return { s, x: 0, y: 0 };
    // Keep the (scaled) content from panning past its own edges.
    const w = vp.clientWidth, h = vp.clientHeight;
    const maxX = (w * (s - 1)) / 2, maxY = (h * (s - 1)) / 2;
    return { s, x: Math.min(maxX, Math.max(-maxX, z.x)), y: Math.min(maxY, Math.max(-maxY, z.y)) };
  };

  const zoomAt = (factor: number, cx: number, cy: number) => {
    setZoom((z) => {
      const vp = viewportRef.current;
      if (!vp) return z;
      const rect = vp.getBoundingClientRect();
      // Point under the cursor, relative to viewport centre.
      const px = cx - rect.left - rect.width / 2;
      const py = cy - rect.top - rect.height / 2;
      const ns = Math.min(MAX_Z, Math.max(MIN_Z, z.s * factor));
      const k = ns / z.s;
      // Zoom toward the cursor: new offset keeps that point stationary.
      return clampZoom({ s: ns, x: px - (px - z.x) * k, y: py - (py - z.y) * k });
    });
  };

  const onWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey && zoom.s <= 1) return; // let the page scroll when not zoomed
    e.preventDefault();
    zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    didDrag.current = false;
    if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()];
      pinchStart.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        s: zoom.s,
        cx: (a.x + b.x) / 2,
        cy: (a.y + b.y) / 2,
      };
      panStart.current = null;
    } else if (ptrs.current.size === 1 && zoom.s > 1) {
      panStart.current = { x: e.clientX, y: e.clientY, ox: zoom.x, oy: zoom.y };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!ptrs.current.has(e.pointerId)) return;
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.current.size === 2 && pinchStart.current) {
      const [a, b] = [...ptrs.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const ps = pinchStart.current;
      const ns = Math.min(MAX_Z, Math.max(MIN_Z, ps.s * (dist / ps.dist)));
      setZoom((z) => {
        const vp = viewportRef.current;
        if (!vp) return z;
        const rect = vp.getBoundingClientRect();
        const px = ps.cx - rect.left - rect.width / 2;
        const py = ps.cy - rect.top - rect.height / 2;
        const k = ns / z.s;
        return clampZoom({ s: ns, x: px - (px - z.x) * k, y: py - (py - z.y) * k });
      });
      didDrag.current = true;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } else if (ptrs.current.size === 1 && panStart.current) {
      const dx = e.clientX - panStart.current.x;
      const dy = e.clientY - panStart.current.y;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        didDrag.current = true;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }
      setZoom((z) => clampZoom({ s: z.s, x: panStart.current!.ox + dx, y: panStart.current!.oy + dy }));
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    ptrs.current.delete(e.pointerId);
    if (ptrs.current.size < 2) pinchStart.current = null;
    if (ptrs.current.size === 0) panStart.current = null;
  };

  const resetZoom = () => setZoom({ s: 1, x: 0, y: 0 });
  // Swallow an orb click that was actually the end of a drag/pinch.
  const guard = (fn: () => void) => () => { if (didDrag.current) { didDrag.current = false; return; } fn(); };

  // Dismiss the card on Escape or a click outside the chart/card.
  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSelected(null); };
    const onDown = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('.pg__orb') && !t.closest('.pg__card') && !t.closest('.pg__rail-row') && !t.closest('.pg__detail')) {
        setSelected(null);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); };
  }, [selected]);

  const pos = (k: ProfileKey) => {
    const m = POSITIONS_BY_KEY[k];
    return { x: m.x * VIEW, y: m.y * VIEW };
  };

  const SEQ_ORDER: ProfileSequence[] = ['activation', 'venus', 'pearl'];
  const sequencesOf = (k: ProfileKey): ProfileSequence[] => {
    const set = new Set<ProfileSequence>([POSITIONS_BY_KEY[k].sequence]);
    for (const ch of PROFILE_CHANNELS) {
      if (ch.from === k || ch.to === k) set.add(ch.sequence);
    }
    return SEQ_ORDER.filter((s) => set.has(s));
  };

  // What is lit. A chosen sequence lights its own spheres and lines; a chosen
  // (or hovered) sphere lights itself and the lines that meet it.
  const focusKey = filter === 'all' ? (selected ?? hovered) : null;
  const touches = (ch: { from: ProfileKey; to: ProfileKey }, k: ProfileKey) => ch.from === k || ch.to === k;
  const hasFocus = filter !== 'all' || focusKey != null;

  const open = (k: ProfileKey) => { setFilter('all'); setSelected((c) => (c === k ? null : k)); };
  const goCard = (k: ProfileKey) => navigate(`/universal-language/${profile[k].gate}`);
  // A click pins the reading. Hover only previews while nothing is pinned.
  const detailKey: ProfileKey = selected ?? hovered ?? 'lifesWork';
  const detailMeta = POSITIONS_BY_KEY[detailKey];
  const detailGate = profile[detailKey];
  const detailCard = detailGate ? CARD_BY_NUMBER.get(detailGate.gate) : undefined;
  const detailIndex = PROFILE_POSITIONS.findIndex((p) => p.key === detailKey);
  const TOTAL = PROFILE_POSITIONS.length;
  // Walk the chart in its own order, one sphere at a time.
  const step = (d: number) => {
    setFilter('all');
    setSelected(PROFILE_POSITIONS[(detailIndex + d + TOTAL) % TOTAL].key);
  };

  // The lines that meet this position, each with the Gene Keys name of its
  // pathway and which way it runs.
  const detailLinks = PROFILE_CHANNELS.flatMap((ch) =>
    ch.from === detailKey ? [{ key: ch.to, pathway: ch.pathway, out: true }]
      : ch.to === detailKey ? [{ key: ch.from, pathway: ch.pathway, out: false }] : []);

  const zoomBy = (f: number) => {
    const r = viewportRef.current?.getBoundingClientRect();
    zoomAt(f, (r?.left ?? 0) + (r?.width ?? 0) / 2, (r?.top ?? 0) + (r?.height ?? 0) / 2);
  };

  return (
    <div className={`pg${NATIVE ? ' pg--phone' : ''}`} ref={wrapRef}>
      {/* ── The three sequences, said plainly. Choosing one lights its part
             of the chart; choosing it again shows the whole chart. ── */}
      <div className="pg__chapters" role="group" aria-label="The three sequences">
        {SEQ_ORDER.map((seq) => (
          <button
            key={seq}
            type="button"
            className={`pg__chapter${filter === seq ? ' is-on' : ''}`}
            aria-pressed={filter === seq}
            onClick={() => { setSelected(null); setFilter((f) => (f === seq ? 'all' : seq)); }}
          >
            <span className="pg__chapter-name">
              <i className="pg__chapter-dot" style={{ borderColor: SEQUENCE_INK[seq] }} aria-hidden />
              {SEQUENCE_SHORT[seq]}
            </span>
            <span className="pg__chapter-about">{SEQUENCE_ABOUT[seq]}</span>
            <span className="pg__chapter-who">
              {PROFILE_POSITIONS.filter((p) => p.sequence === seq).map((p) => p.label).join(' · ')}
            </span>
          </button>
        ))}
      </div>

      {/* ── The chart, and the reading of the sphere you are on ── */}
      <div className="pg__work">
        <div className={`pg__canvas${hasFocus ? ' has-focus' : ''}`}>
          <div
            className={`pg__viewport${zoom.s > 1 ? ' is-zoomed' : ''}`}
            ref={viewportRef}
            onWheel={onWheel}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
          <div className="pg__pan" style={{ transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.s})` }}>
          <svg viewBox={NATIVE ? '110 8 500 646' : '-30 2 780 656'} className="pg__svg" preserveAspectRatio="xMidYMid meet">
            <defs>
              <radialGradient id="pg-sphere" cx="38%" cy="30%" r="78%">
                <stop offset="0%" className="pg__stop-hi" />
                <stop offset="100%" className="pg__stop-lo" />
              </radialGradient>
              {SEQ_ORDER.map((seq) => (
                <marker key={seq} id={`arrow-${seq}`} viewBox="0 0 8.66 10" refX="8" refY="5" markerWidth="12" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
                  <path d="M0,0 L8.66,5 L0,10 z" style={{ fill: SEQUENCE_INK[seq] }} />
                </marker>
              ))}
            </defs>

            {/* Lines. One that meets the sphere you are on carries its name. */}
            <g>
              {PROFILE_CHANNELS.map((ch, i) => {
                const pa = pos(ch.from), pb = pos(ch.to);
                const named = focusKey != null && touches(ch, focusKey);
                const lit = filter !== 'all' ? ch.sequence === filter : named;
                const dx = pb.x - pa.x, dy = pb.y - pa.y;
                const len = Math.hypot(dx, dy) || 1;
                const ux = dx / len, uy = dy / len;
                let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
                if (angle > 90 || angle < -90) angle += 180;
                return (
                  <g key={i} className={`pg__link${lit ? ' is-lit' : ''}`}>
                    <line
                      x1={pa.x + ux * (R + 3)} y1={pa.y + uy * (R + 3)}
                      x2={pb.x - ux * (R + 9)} y2={pb.y - uy * (R + 9)}
                      style={{ stroke: SEQUENCE_INK[ch.sequence] }}
                      markerEnd={`url(#arrow-${ch.sequence})`}
                      className="pg__channel"
                    />
                    {named && len - 2 * R - 14 >= ch.pathway.length * (NATIVE ? 12 : 8.5) && (
                      <text
                        className="pg__pathway"
                        fontSize={NATIVE ? 15 : 10.5}
                        transform={`translate(${(pa.x + pb.x) / 2} ${(pa.y + pb.y) / 2}) rotate(${angle})`}
                        dy={-6}
                      >{ch.pathway}</text>
                    )}
                  </g>
                );
              })}
            </g>

            {/* Spheres */}
            {PROFILE_POSITIONS.map((meta) => {
              const gl = profile[meta.key];
              if (!gl) return null;
              const card = CARD_BY_NUMBER.get(gl.gate);
              const p = pos(meta.key);
              const isSel = selected === meta.key;
              const seqs = sequencesOf(meta.key);
              const inSeq = filter !== 'all'
                ? meta.sequence === filter
                : focusKey != null && (meta.key === focusKey || PROFILE_CHANNELS.some((ch) => touches(ch, focusKey) && touches(ch, meta.key)));

              const W = 150, H = NATIVE ? 36 : 30, pad = R + (NATIVE ? 10 : 14);
              const labelSide = NATIVE && (meta.key === 'radiance' || meta.key === 'evolution') ? 'bottom'
                : NATIVE && (meta.key === 'iq' || meta.key === 'eq') ? 'top' : meta.labelSide;
              let lx = p.x - W / 2, ly = p.y - H / 2; let align = 'is-center';
              if (labelSide === 'left')   { lx = p.x - pad - W; align = 'is-right'; }
              if (labelSide === 'right')  { lx = p.x + pad;     align = 'is-left'; }
              if (labelSide === 'top')    { ly = p.y - pad - H; align = 'is-center'; }
              if (labelSide === 'bottom') { ly = p.y + pad;     align = 'is-center'; }

              // The card's hexagram, drawn inside the sphere where there is room.
              const lines = !NATIVE && card ? hexagramLineBooleans(card.iching.upper_trigram.symbol, card.iching.lower_trigram.symbol) : null;
              const GW = 24, LH = 2.6, GAP = 2.1, GTOP = -22;

              return (
                <g key={meta.key} className={`pg__node${isSel ? ' is-sel' : ''}${inSeq ? ' in-seq' : ''}`}>
                  <foreignObject x={lx} y={ly} width={W} height={H} className="pg__label-fo">
                    <div className={`pg__label ${align}`}><span className="pg__name">{meta.label}</span></div>
                  </foreignObject>
                  <g
                    transform={`translate(${p.x} ${p.y})`}
                    className="pg__orb"
                    tabIndex={0}
                    role="button"
                    aria-label={`${meta.label}, gate ${gl.gate} line ${gl.line}, ${card?.card_name ?? ''}`}
                    aria-pressed={isSel}
                    onMouseEnter={() => setHovered(meta.key)}
                    onMouseLeave={() => setHovered((c) => (c === meta.key ? null : c))}
                    onFocus={() => setHovered(meta.key)}
                    onBlur={() => setHovered((c) => (c === meta.key ? null : c))}
                    onClick={guard(() => open(meta.key))}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(meta.key); } }}
                  >
                    {NATIVE_BUILD && <circle r={44} fill="transparent" className="pg__hit" />}
                    <circle r={R + 5} className="pg__ring" />
                    <circle r={R} className="pg__circle" style={{ stroke: SEQUENCE_INK[seqs[0]] }} />
                    {/* A position that belongs to two sequences wears both: the
                        right half of its rim takes the second one's tint. */}
                    {seqs.length >= 2 && (
                      <circle r={R} className="pg__circle-2" transform="rotate(-90)"
                        strokeDasharray={`${Math.PI * R} ${Math.PI * R}`} style={{ stroke: SEQUENCE_INK[seqs[1]] }} />
                    )}
                    {lines && (
                      <g className="pg__glyph" aria-hidden>
                        {lines.map((solid, li) => {
                          const y = GTOP + li * (LH + GAP);
                          return solid
                            ? <rect key={li} x={-GW / 2} y={y} width={GW} height={LH} />
                            : <React.Fragment key={li}>
                                <rect x={-GW / 2} y={y} width={GW * 0.42} height={LH} />
                                <rect x={GW / 2 - GW * 0.42} y={y} width={GW * 0.42} height={LH} />
                              </React.Fragment>;
                        })}
                      </g>
                    )}
                    <text className="pg__gate" fontSize={NATIVE ? 26 : 11} y={NATIVE ? 9 : 22}>{gl.gate}.{gl.line}</text>
                  </g>
                </g>
              );
            })}
          </svg>
          </div>{/* .pg__pan */}
          </div>{/* .pg__viewport */}

          <div className="pg__stage-foot">
            <p className="pg__hint">Choose a sphere to read it. The arrows show how one leads to the next.</p>
            <div className="pg__zoom" role="group" aria-label="Zoom the chart">
              <button type="button" className="pg__zoom-btn" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.3)}>−</button>
              <button type="button" className="pg__zoom-btn" aria-label="Reset zoom" onClick={resetZoom} disabled={zoom.s === 1}>{Math.round(zoom.s * 100)}%</button>
              <button type="button" className="pg__zoom-btn" aria-label="Zoom in" onClick={() => zoomBy(1.3)}>+</button>
            </div>
          </div>
        </div>

        <aside className="pg__rail pg__rail--detail" aria-live="polite">
          <div className={`pg__detail${NATIVE && selected ? ' is-open' : ''}`} role="region" aria-label="Selected Birthday position">
            <div className="pg__detail-bar">
              <span className="pg__detail-seq">
                <i className="pg__chapter-dot" style={{ borderColor: SEQUENCE_INK[detailMeta.sequence] }} aria-hidden />
                {SEQUENCE_LABEL[detailMeta.sequence]}
              </span>
              <span className="pg__step">
                <button type="button" className="pg__step-btn" aria-label="Previous position" onClick={() => step(-1)}>←</button>
                <span className="pg__step-count">{detailIndex + 1} of {TOTAL}</span>
                <button type="button" className="pg__step-btn" aria-label="Next position" onClick={() => step(1)}>→</button>
                {NATIVE && selected && <button className="pg__detail-close" aria-label="Close position details" onClick={() => setSelected(null)}>Close ×</button>}
              </span>
            </div>
            <div className="pg__detail-top">
              {detailCard && (
                <img className="pg__detail-img" src={ulCardImageUrl(detailGate.gate, 640)} alt="" decoding="async" />
              )}
              <div className="pg__detail-title">
                <h2 className="pg__detail-name">{detailMeta.label}</h2>
                <p className="pg__detail-role">{detailMeta.role}</p>
              </div>
            </div>
            <div className="pg__detail-body">
              {/* What the number in the sphere means, said once, in words. */}
              <p className="pg__detail-key">
                <span>Card {detailGate.gate}, line {detailGate.line}</span>
                {detailCard && <strong className="pg__detail-art">{detailCard.card_name}</strong>}
              </p>
              {detailCard?.gene_keys?.gift && (
                <dl className="pg__detail-triad">
                  <div><dt>Shadow</dt><dd>{detailCard.gene_keys.shadow}</dd></div>
                  <div className="is-gift"><dt>Gift</dt><dd>{detailCard.gene_keys.gift}</dd></div>
                  <div><dt>Siddhi</dt><dd>{detailCard.gene_keys.siddhi}</dd></div>
                </dl>
              )}
              {detailLinks.length > 0 && (
                <div className="pg__connections">
                  <span>Connected with</span>
                  <div>
                    {detailLinks.map((link) => (
                      <button key={`${link.key}-${link.pathway}`} onClick={() => { setFilter('all'); setSelected(link.key); }}>
                        <b aria-hidden>{link.out ? '→' : '←'}</b>{POSITIONS_BY_KEY[link.key].label}<i>{link.pathway}</i>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <button className="pg__detail-open" onClick={() => goCard(detailKey)}>Open the card →</button>
            </div>
          </div>
        </aside>
      </div>

      {/* ── Your eleven cards as the artworks they are, sequence by sequence ── */}
      <div className="pg__list-view">
        {SEQ_ORDER.map((seq) => (
          <section key={seq} className="pg__band">
            <h2 className="pg__band-label">{SEQUENCE_LABEL[seq]}</h2>
            <p className="pg__band-about">{SEQUENCE_ABOUT[seq]}</p>
            <ul className="pg__list">
              {PROFILE_POSITIONS.filter((p) => p.sequence === seq).map((meta) => {
                const gl = profile[meta.key];
                if (!gl) return null;
                const card = CARD_BY_NUMBER.get(gl.gate);
                return (
                  <li key={meta.key}>
                    <a href={`/universal-language/${gl.gate}`} className="pg__tile">
                      <img className="pg__tile-img" src={ulCardImageUrl(gl.gate, 640)} alt="" loading="lazy" decoding="async" />
                      <span className="pg__tile-head">
                        <span className="pg__tile-name">{meta.label}</span>
                        <span className="pg__tile-gate">{gl.gate}.{gl.line}</span>
                      </span>
                      <span className="pg__tile-art">{card ? card.card_name : `Card ${gl.gate}`}</span>
                      <span className="pg__tile-role">{meta.role}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      <style>{`
        /* The three family tints: the theme's own, muted into the wood so they
           sit inside the page's bronze and never read as a coloured fill. */
        .pg {
          display: block;
          --pg-activation: color-mix(in oklab, var(--seq-activation-day) 58%, var(--color-wood-600));
          --pg-venus: color-mix(in oklab, var(--seq-venus-day) 58%, var(--color-wood-600));
          --pg-pearl: color-mix(in oklab, var(--seq-pearl-day) 58%, var(--color-wood-600));
          --pg-disc: color-mix(in oklab, var(--color-bronze-400) 10%, var(--color-paper-50));
          --pg-disc-hi: color-mix(in oklab, var(--color-wood-50) 70%, var(--color-paper-50));
          --pg-line: color-mix(in oklab, var(--color-wood-600) 24%, transparent);
        }
        .dark .pg {
          --pg-activation: color-mix(in oklab, var(--seq-activation-night) 62%, var(--color-wood-600));
          --pg-venus: color-mix(in oklab, var(--seq-venus-night) 62%, var(--color-wood-600));
          --pg-pearl: color-mix(in oklab, var(--seq-pearl-night) 62%, var(--color-wood-600));
          --pg-disc: color-mix(in oklab, var(--color-bronze-400) 9%, var(--color-paper-50));
          --pg-disc-hi: color-mix(in oklab, var(--color-bronze-400) 24%, var(--color-paper-50));
        }
        .pg :is(button, a):focus-visible { outline: 2px solid var(--color-bronze-400); outline-offset: 2px; }

        /* ── the three sequences: one plate of three cells ── */
        .pg__chapters { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1px; background: var(--pg-line); border: 1px solid var(--pg-line); margin-bottom: var(--space-5); }
        .pg__chapter { display: grid; align-content: start; gap: var(--space-1); padding: var(--space-4) var(--space-5); border: 0; background: var(--color-paper-50); color: inherit; text-align: left; cursor: pointer; transition: background 0.2s, box-shadow 0.2s; }
        .pg__chapter:hover { background: color-mix(in oklab, var(--color-bronze-400) 6%, var(--color-paper-50)); }
        .pg__chapter.is-on { background: color-mix(in oklab, var(--color-bronze-400) 13%, var(--color-paper-50)); box-shadow: inset 0 -2px 0 var(--color-action); }
        .pg__chapter-name { display: flex; align-items: center; gap: var(--space-2); font-family: var(--font-brand); font-size: var(--text-label); letter-spacing: 0.24em; text-transform: uppercase; color: var(--color-bronze-600); }
        .pg__chapter-dot { flex: none; width: 9px; aspect-ratio: 1; border-radius: 50%; border: 1.5px solid; }
        .pg__chapter-about { font-family: var(--font-display); font-size: var(--text-card-title); line-height: var(--type-4-leading); color: var(--color-wood-900); }
        .pg__chapter-who { font-family: var(--font-reading); font-size: var(--text-caption); color: var(--color-wood-600); }

        /* ── workspace ── */
        .pg__work { display: grid; gap: var(--space-5); }
        .pg__canvas { position: relative; border: 1px solid var(--pg-line); background: radial-gradient(circle at 50% 46%, color-mix(in oklab, var(--color-bronze-400) 9%, transparent), transparent 62%); }
        .pg__svg { width: 100%; height: auto; overflow: visible; display: block; }
        .pg__viewport { position: relative; overflow: hidden; touch-action: pan-y; }
        .pg__viewport.is-zoomed { cursor: grab; touch-action: none; }
        .pg__viewport.is-zoomed:active { cursor: grabbing; }
        .pg__pan { transform-origin: center center; will-change: transform; }
        .pg__stage-foot { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); padding: var(--space-2) var(--space-3) var(--space-2) var(--space-4); border-top: 1px solid var(--pg-line); }
        .pg__hint { margin: 0; font-family: var(--font-reading); font-size: var(--text-caption); color: var(--color-wood-600); }
        .pg__zoom { display: inline-flex; flex: none; }
        .pg__zoom-btn { min-width: var(--control-h); min-block-size: var(--control-h); border: 0; background: transparent; cursor: pointer; font-family: var(--font-ui); font-size: var(--text-label); letter-spacing: 0.04em; color: var(--color-wood-700); display: inline-flex; align-items: center; justify-content: center; }
        .pg__zoom-btn:hover:not(:disabled) { color: var(--color-wood-900); background: color-mix(in oklab, var(--color-bronze-400) 14%, transparent); }
        .pg__zoom-btn:disabled { opacity: 0.55; cursor: default; }

        /* ── lines ── */
        .pg__channel { stroke-width: 1.25; opacity: 0.85; transition: opacity 0.3s, stroke-width 0.3s; }
        .pg__link.is-lit .pg__channel { opacity: 1; stroke-width: 2.25; }
        .pg__canvas.has-focus .pg__link:not(.is-lit) .pg__channel { opacity: 0.18; }
        .pg__pathway { font-family: var(--font-ui); letter-spacing: 0.14em; text-transform: uppercase; text-anchor: middle; fill: var(--color-wood-900); stroke: var(--color-paper-50); stroke-width: 5; paint-order: stroke; stroke-linejoin: round; pointer-events: none; }

        /* ── spheres: a lit medallion in the page's own paper, a thin rim in
              its family's tint, the card's hexagram and number in ink. The one
              you are reading turns to the site's bronze. ── */
        .pg__stop-hi { stop-color: var(--pg-disc-hi); }
        .pg__stop-lo { stop-color: var(--pg-disc); }
        .pg__orb { cursor: pointer; outline: none; }
        .pg__node { transition: opacity 0.25s; }
        .pg__canvas.has-focus .pg__node:not(.in-seq) { opacity: 0.38; }
        .pg__ring { fill: none; stroke: color-mix(in oklab, var(--color-wood-600) 18%, transparent); stroke-width: 1; transition: stroke 0.25s; }
        .pg__circle { fill: url(#pg-sphere); stroke-width: 1.5; transition: fill 0.25s, stroke-width 0.25s; }
        .pg__circle-2 { fill: none; stroke-width: 1.5; pointer-events: none; transition: stroke-width 0.25s; }
        .pg__node.in-seq :is(.pg__circle, .pg__circle-2) { stroke-width: 2.25; }
        .pg__orb:hover .pg__ring { stroke: var(--color-bronze-400); }
        .pg__node.is-sel .pg__circle { fill: var(--color-action); stroke: var(--color-action) !important; }
        .pg__node.is-sel .pg__circle-2 { stroke: transparent !important; }
        .pg__node.is-sel :is(.pg__gate, .pg__glyph) { fill: var(--color-action-ink); }
        .pg__node.is-sel .pg__ring { stroke: var(--color-action); }
        .pg__orb:focus-visible .pg__ring { stroke: var(--color-bronze-400); stroke-width: 2.5; }
        .pg__glyph { fill: var(--color-wood-800); pointer-events: none; }
        .pg__gate { fill: var(--color-wood-900); font-family: var(--font-ui); font-weight: 600; letter-spacing: 0.08em; text-anchor: middle; pointer-events: none; }
        .pg--phone .pg__gate { letter-spacing: 0; font-variant-numeric: tabular-nums; }
        .pg__label-fo { overflow: visible; pointer-events: none; }
        .pg__label { display: flex; height: 100%; justify-content: center; align-items: center; }
        .pg__label.is-left { justify-content: flex-start; }
        .pg__label.is-right { justify-content: flex-end; }
        .pg__name { display: inline-block; text-shadow: 0 0 3px var(--color-paper-50), 0 0 6px var(--color-paper-50), 0 0 9px var(--color-paper-50); font-family: var(--font-display); font-size: 20px; font-weight: 500; color: var(--color-wood-900); white-space: nowrap; }
        .pg--phone .pg__name { font-size: 26px; }
        .pg__node.is-sel .pg__name { color: var(--color-bronze-600); }

        /* ── the reading ── */
        .pg__rail { width: 100%; min-width: 0; }
        .pg__detail { border: 1px solid var(--pg-line); background: var(--color-paper-50); }
        .pg__detail-bar { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); padding: var(--space-1) var(--space-2) var(--space-1) var(--space-4); border-bottom: 1px solid var(--pg-line); }
        .pg__detail-seq { display: flex; align-items: center; gap: var(--space-2); font-family: var(--font-brand); font-size: var(--text-label); letter-spacing: 0.2em; text-transform: uppercase; color: var(--color-bronze-600); }
        .pg__step { display: inline-flex; align-items: center; flex: none; }
        .pg__step-btn { min-width: var(--control-h); min-block-size: var(--control-h); border: 0; background: transparent; cursor: pointer; font-family: var(--font-ui); font-size: var(--text-body); color: var(--color-wood-700); }
        .pg__step-btn:hover { color: var(--color-bronze-600); }
        .pg__step-count { font-family: var(--font-ui); font-size: var(--text-label); letter-spacing: 0.08em; color: var(--color-wood-600); white-space: nowrap; font-variant-numeric: tabular-nums; }
        .pg__detail-close { border: 0; background: transparent; cursor: pointer; font-family: var(--font-ui); font-size: var(--text-caption); color: var(--color-wood-700); min-block-size: var(--control-h); margin-left: var(--space-2); }
        .pg__detail-top { display: flex; flex-direction: column; }
        .pg__detail-img { display: block; width: 100%; aspect-ratio: 1; object-fit: cover; background: var(--pg-disc); }
        .pg__detail-title { min-width: 0; padding: var(--space-4) var(--space-4) 0; }
        .pg__detail-name { font-family: var(--font-display); font-size: var(--text-section-heading); font-weight: 500; line-height: var(--type-5-leading); color: var(--color-wood-900); margin: 0; }
        .pg__detail-role { font-family: var(--font-reading); font-size: var(--text-body); line-height: var(--type-3-leading); color: var(--color-wood-800); margin: var(--space-2) 0 0; }
        .pg__detail-body { padding: var(--space-4); display: grid; gap: var(--space-4); }
        .pg__detail-key { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: var(--space-1) var(--space-3); margin: 0; font-family: var(--font-ui); font-size: var(--text-label); letter-spacing: 0.12em; text-transform: uppercase; color: var(--color-wood-600); }
        .pg__detail-art { font-family: var(--font-display); font-size: var(--text-body); font-weight: 500; letter-spacing: 0; text-transform: none; color: var(--color-wood-900); }
        .pg__detail-triad { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1px; margin: 0; background: var(--pg-line); border: 1px solid var(--pg-line); }
        .pg__detail-triad > div { display: grid; gap: var(--space-1); align-content: start; padding: var(--space-3) var(--space-2); background: var(--color-paper-50); text-align: center; }
        .pg__detail-triad dt { font-family: var(--font-ui); font-size: var(--text-label); letter-spacing: 0.14em; text-transform: uppercase; color: var(--color-wood-600); }
        .pg__detail-triad dd { margin: 0; font-family: var(--font-reading); font-size: var(--text-caption); color: var(--color-wood-800); overflow-wrap: anywhere; }
        .pg__detail-triad .is-gift { background: color-mix(in oklab, var(--color-bronze-400) 11%, var(--color-paper-50)); }
        .pg__detail-triad .is-gift dt { color: var(--color-bronze-600); }
        .pg__detail-triad .is-gift dd { color: var(--color-wood-900); }
        .pg__connections > span { display: block; font-family: var(--font-ui); font-size: var(--text-label); letter-spacing: 0.14em; text-transform: uppercase; color: var(--color-wood-600); margin-bottom: var(--space-1); }
        .pg__connections > div { display: grid; }
        .pg__connections button { display: flex; align-items: baseline; gap: var(--space-2); min-block-size: var(--control-h); padding: 0; border: 0; border-top: 1px solid var(--pg-line); background: transparent; cursor: pointer; text-align: left; font-family: var(--font-reading); font-size: var(--text-caption); color: var(--color-wood-900); }
        .pg__connections button:hover { color: var(--color-bronze-600); }
        .pg__connections button b { font-weight: 400; color: var(--color-bronze-600); }
        .pg__connections button i { margin-left: auto; font-style: normal; font-family: var(--font-ui); font-size: var(--text-label); letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-wood-600); }
        .pg__detail-open { display: flex; align-items: center; justify-content: center; width: 100%; min-block-size: var(--control-h); border: 0; border-radius: var(--radius-control); background: var(--color-action); color: var(--color-action-ink); cursor: pointer; font-family: var(--font-ui); font-size: var(--text-label); letter-spacing: 0.16em; text-transform: uppercase; }

        /* ── the eleven artworks ── */
        .pg__list-view { display: grid; gap: var(--space-7); margin-top: var(--space-7); padding-top: var(--space-7); border-top: 1px solid var(--pg-line); }
        .pg__band-label { font-family: var(--font-brand); font-size: var(--text-label); letter-spacing: 0.3em; text-transform: uppercase; color: var(--color-bronze-600); margin: 0 0 var(--space-1); }
        .pg__band-about { font-family: var(--font-display); font-size: var(--text-section-heading); line-height: var(--type-5-leading); color: var(--color-wood-900); margin: 0 0 var(--space-5); }
        .pg__list { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-5) var(--space-4); }
        .pg__tile { display: grid; gap: var(--space-1); text-decoration: none; color: inherit; }
        .pg__tile-img { display: block; width: 100%; aspect-ratio: 1; object-fit: cover; background: var(--pg-disc); margin-bottom: var(--space-2); outline: 1px solid var(--pg-line); outline-offset: -1px; transition: outline-color 0.2s; }
        .pg__tile:hover .pg__tile-img { outline-color: var(--color-bronze-400); }
        .pg__tile-head { display: flex; align-items: baseline; justify-content: space-between; gap: var(--space-2); }
        .pg__tile-name { font-family: var(--font-display); font-size: var(--text-card-title); line-height: var(--type-4-leading); color: var(--color-wood-900); }
        .pg__tile-gate { font-family: var(--font-ui); font-size: var(--text-label); letter-spacing: 0.12em; color: var(--color-bronze-600); }
        .pg__tile-art { font-family: var(--font-ui); font-size: var(--text-label); letter-spacing: 0.12em; text-transform: uppercase; color: var(--color-wood-600); }
        .pg__tile-role { font-family: var(--font-reading); font-size: var(--text-caption); line-height: var(--type-2-leading); color: var(--color-wood-700); }

        @media (max-width: 879px) {
          .pg__chapter { padding: var(--space-3); }
          .pg__chapter-name { letter-spacing: 0.04em; gap: var(--space-1); }
          .pg__detail-triad > div { padding-inline: var(--space-1); }
          .pg__chapter-about { font-family: var(--font-reading); font-size: var(--text-caption); line-height: var(--type-2-leading); }
          .pg__chapter-who { display: none; }
          .pg__detail-top { flex-direction: row; align-items: center; padding: var(--space-4) var(--space-4) 0; gap: var(--space-4); }
          .pg__detail-img { flex: none; width: 6rem; }
          .pg__detail-title { flex: 1; padding: 0; }
          .pg__detail-body { padding-top: var(--space-3); }
          .pg__hint { font-size: var(--text-label); }
        }

        @media (min-width: 880px) {
          .pg__work { grid-template-columns: minmax(0, 1fr) minmax(18rem, 22rem); gap: var(--space-6); align-items: start; }
          .pg__svg { max-block-size: max(30rem, calc(100svh - var(--nav-height, 0px) - 15rem)); }
          .pg__list { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--space-6) var(--space-5); }
        }

        @media (prefers-reduced-motion: reduce) {
          .pg__circle, .pg__circle-2, .pg__ring, .pg__channel, .pg__node, .pg__chapter { transition: none; }
        }
      `}</style>
    </div>
  );
};

export default ProfileGraph;
