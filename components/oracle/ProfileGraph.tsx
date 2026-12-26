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
import { INDEX_BY_NUMBER as CARD_BY_NUMBER } from '../../data/oracleIndex';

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
  const R = NATIVE ? 35 : 30;         // orb radius in viewBox units
  // selected = the pinned sphere whose card is open (click). hovered = a
  // transient highlight (mouse/keyboard). filter = which sequence is focused.
  const [selected, setSelected] = useState<ProfileKey | null>(null);
  const [hovered, setHovered] = useState<ProfileKey | null>(null);
  const [fromList, setFromList] = useState(false);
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
      if (!t.closest('.pg__orb') && !t.closest('.pg__card') && !t.closest('.pg__list-view') && !t.closest('.pg__detail')) {
        setSelected(null);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); };
  }, [selected]);

  // Choosing a sphere opens its row in the list; bring that row into view.
  useEffect(() => {
    if (!selected) return;
    const target = NATIVE && !fromList ? '.pg__canvas' : `[data-pg-row="${selected}"]`;
    wrapRef.current?.querySelector(target)?.scrollIntoView({ block: NATIVE && !fromList ? 'start' : 'nearest', behavior: 'smooth' });
  }, [selected, NATIVE, fromList]);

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
  const zoomBy = (f: number) => {
    const r = viewportRef.current?.getBoundingClientRect();
    zoomAt(f, (r?.left ?? 0) + (r?.width ?? 0) / 2, (r?.top ?? 0) + (r?.height ?? 0) / 2);
  };

  // The lines that meet a position, each with the Gene Keys name of its
  // pathway and which way it runs.
  const linksOf = (k: ProfileKey) => PROFILE_CHANNELS.flatMap((ch) =>
    ch.from === k ? [{ key: ch.to, pathway: ch.pathway, out: true }]
      : ch.to === k ? [{ key: ch.from, pathway: ch.pathway, out: false }] : []);

  // Everything there is to say about one position. Shown in one place only:
  // inside its opened row, or on a phone in the sheet beside the chart.
  const reading = (k: ProfileKey) => {
    const meta = POSITIONS_BY_KEY[k];
    const gl = profile[k];
    const card = CARD_BY_NUMBER.get(gl.gate);
    const links = linksOf(k);
    return (
      <>
        <p className="pg__detail-role">{meta.role}</p>
        {/* What the number in the sphere means, said once, in words. */}
        <p className="pg__detail-key">Card {gl.gate}, line {gl.line}{card ? ` · ${card.card_name}` : ''}</p>
        {card?.gene_keys?.gift && (
          <dl className="pg__detail-triad">
            <div><dt>Shadow</dt><dd>{card.gene_keys.shadow}</dd></div>
            <div><dt>Gift</dt><dd>{card.gene_keys.gift}</dd></div>
            <div><dt>Siddhi</dt><dd>{card.gene_keys.siddhi}</dd></div>
          </dl>
        )}
        {links.length > 0 && (
          <div className="pg__connections">
            <span>Connected with</span>
            <div>
              {links.map((link) => (
                <button key={`${link.key}-${link.pathway}`} type="button" onClick={() => { setFilter('all'); setSelected(link.key); }}>
                  <b aria-hidden>{link.out ? '→' : '←'}</b>{POSITIONS_BY_KEY[link.key].label}<i>{link.pathway}</i>
                </button>
              ))}
            </div>
          </div>
        )}
        <button type="button" className="pg__detail-open" onClick={() => goCard(k)}>Open the card →</button>
      </>
    );
  };

  return (
    <div className={`pg${NATIVE ? ' pg--phone' : ''}`} ref={wrapRef}>
      <div className="pg__work">
        {/* ── The chart ── */}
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
          <svg viewBox={NATIVE ? '44 8 632 646' : '-30 2 780 656'} className="pg__svg" preserveAspectRatio="xMidYMid meet">
            <defs>
              {SEQ_ORDER.map((seq) => (
                <marker key={seq} id={`arrow-${seq}`} viewBox="0 0 8.66 10" refX="8" refY="5" markerWidth={NATIVE ? 9 : 11} markerHeight={NATIVE ? 9 : 11} markerUnits="userSpaceOnUse" orient="auto-start-reverse">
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
                      x2={pb.x - ux * (R + (NATIVE ? 6 : 9))} y2={pb.y - uy * (R + (NATIVE ? 6 : 9))}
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

              const W = 150, H = NATIVE ? 36 : 30, pad = R + (NATIVE ? 9 : 14);
              // Phone and desktop place every name on the same side of its sphere.
              const labelSide = meta.labelSide;
              let lx = p.x - W / 2, ly = p.y - H / 2; let align = 'is-center';
              if (labelSide === 'left')   { lx = p.x - pad - W; align = 'is-right'; }
              if (labelSide === 'right')  { lx = p.x + pad;     align = 'is-left'; }
              if (labelSide === 'top')    { ly = p.y - pad - H; align = 'is-center'; }
              if (labelSide === 'bottom') { ly = p.y + pad;     align = 'is-center'; }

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
                    onClick={guard(() => { setFromList(false); open(meta.key); })}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFromList(false); open(meta.key); } }}
                  >
                    {NATIVE_BUILD && <circle r={44} fill="transparent" className="pg__hit" />}
                    <circle r={R} className="pg__circle" style={{ stroke: SEQUENCE_INK[seqs[0]] }} />
                    {/* A position that belongs to two sequences wears both: the
                        right half of its rim takes the second one's tint. */}
                    {seqs.length >= 2 && (
                      <circle r={R} className="pg__circle-2" transform="rotate(-90)"
                        strokeDasharray={`${Math.PI * R} ${Math.PI * R}`} style={{ stroke: SEQUENCE_INK[seqs[1]] }} />
                    )}
                    <text className="pg__gate" fontSize={NATIVE ? 26 : 17} y={NATIVE ? 9 : 6}>{gl.gate}.{gl.line}</text>
                  </g>
                </g>
              );
            })}
          </svg>
          </div>{/* .pg__pan */}
          </div>{/* .pg__viewport */}

          <div className="pg__zoom" role="group" aria-label="Zoom the chart">
            <button type="button" className="pg__zoom-btn" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.3)}>−</button>
            <button type="button" className="pg__zoom-btn" aria-label="Reset zoom" onClick={resetZoom} disabled={zoom.s === 1}>{Math.round(zoom.s * 100)}%</button>
            <button type="button" className="pg__zoom-btn" aria-label="Zoom in" onClick={() => zoomBy(1.3)}>+</button>
          </div>
        </div>

        {/* On a phone the chart fills the screen, so the sphere you tap is
            read in a sheet beside it instead of far below in the list. */}
        {NATIVE && selected && !fromList && (
          <aside className="pg__detail is-open" role="region" aria-label="Selected Birthday position" aria-live="polite">
            <div className="pg__detail-head">
              <div>
                <div className="pg__detail-seq">{SEQUENCE_LABEL[POSITIONS_BY_KEY[selected].sequence]}</div>
                <h2 className="pg__detail-name">{POSITIONS_BY_KEY[selected].label}</h2>
              </div>
              <button type="button" className="pg__detail-close" aria-label="Close position details" onClick={() => setSelected(null)}>Close ×</button>
            </div>
            {reading(selected)}
          </aside>
        )}

        {/* ── The same eleven, as one list. A row opens to its reading; the
               row and its sphere are one selection. ── */}
        <div className="pg__list-view">
          {SEQ_ORDER.map((seq) => (
            <section key={seq} className="pg__band">
              <button
                type="button"
                className={`pg__band-head${filter === seq ? ' is-on' : ''}`}
                aria-pressed={filter === seq}
                onClick={() => { setSelected(null); setFilter((f) => (f === seq ? 'all' : seq)); }}
              >
                <span className="pg__band-label">{SEQUENCE_LABEL[seq]}</span>
                <span className="pg__band-about">{SEQUENCE_ABOUT[seq]}</span>
              </button>
              <ul className="pg__list">
                {PROFILE_POSITIONS.filter((p) => p.sequence === seq).map((meta) => {
                  const gl = profile[meta.key];
                  if (!gl) return null;
                  const card = CARD_BY_NUMBER.get(gl.gate);
                  const isOpen = (!NATIVE || fromList) && selected === meta.key;
                  const on = selected === meta.key || hovered === meta.key;
                  return (
                    <li key={meta.key} className={`pg__item${isOpen ? ' is-open' : ''}${on ? ' is-on' : ''}`} data-pg-row={meta.key}>
                      <button
                        type="button"
                        className="pg__row"
                        aria-expanded={isOpen}
                        onClick={() => { setFromList(true); open(meta.key); }}
                        onMouseEnter={() => setHovered(meta.key)}
                        onMouseLeave={() => setHovered((c) => (c === meta.key ? null : c))}
                      >
                        <span className="pg__row-dot" style={{ borderColor: SEQUENCE_INK[meta.sequence] }} aria-hidden />
                        <span className="pg__row-name">{meta.label}</span>
                        <span className="pg__row-art">{card ? card.card_name : `Card ${gl.gate}`}</span>
                        <span className="pg__row-gate">{gl.gate}.{gl.line}</span>
                      </button>
                      {isOpen && <div className="pg__row-more">{reading(meta.key)}</div>}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>

      <style>{`
        /* The three family tints: the theme's own, muted into the wood so they
           sit inside the page's bronze and never read as a coloured fill. */
        .pg {
          display: block;
          --pg-activation: color-mix(in oklab, var(--seq-activation-day) 58%, var(--color-wood-600));
          --pg-venus: color-mix(in oklab, var(--seq-venus-day) 58%, var(--color-wood-600));
          --pg-pearl: color-mix(in oklab, var(--seq-pearl-day) 58%, var(--color-wood-600));
          --pg-disc: color-mix(in oklab, var(--color-bronze-400) 8%, var(--color-paper-50));
          --pg-line: color-mix(in oklab, var(--color-wood-600) 20%, transparent);
        }
        .dark .pg {
          --pg-activation: color-mix(in oklab, var(--seq-activation-night) 62%, var(--color-wood-600));
          --pg-venus: color-mix(in oklab, var(--seq-venus-night) 62%, var(--color-wood-600));
          --pg-pearl: color-mix(in oklab, var(--seq-pearl-night) 62%, var(--color-wood-600));
        }
        .pg :is(button, a):focus-visible { outline: 2px solid var(--color-bronze-400); outline-offset: 2px; }

        .pg__work { display: grid; gap: var(--space-5); }
        .pg__canvas { position: relative; }
        .pg__svg { width: 100%; height: auto; overflow: visible; display: block; }
        .pg__viewport { position: relative; overflow: hidden; touch-action: pan-y; }
        .pg__viewport.is-zoomed { cursor: grab; touch-action: none; }
        .pg__viewport.is-zoomed:active { cursor: grabbing; }
        .pg__pan { transform-origin: center center; will-change: transform; }
        .pg__zoom { display: flex; justify-content: flex-end; opacity: 0.7; transition: opacity 0.2s; }
        .pg__zoom:hover, .pg__zoom:focus-within { opacity: 1; }
        .pg__zoom-btn { min-width: var(--control-h); min-block-size: var(--control-h); border: 0; background: transparent; cursor: pointer; font-family: var(--font-ui); font-size: var(--text-label); letter-spacing: 0.04em; color: var(--color-wood-600); display: inline-flex; align-items: center; justify-content: center; }
        .pg__zoom-btn:hover:not(:disabled) { color: var(--color-wood-900); }
        .pg__zoom-btn:disabled { cursor: default; }

        /* ── lines ── */
        .pg__channel { stroke-width: 1.25; opacity: 0.85; transition: opacity 0.3s, stroke-width 0.3s; }
        .pg__link.is-lit .pg__channel { opacity: 1; stroke-width: 2.25; }
        .pg__canvas.has-focus .pg__link:not(.is-lit) .pg__channel { opacity: 0.16; }
        .pg__pathway { font-family: var(--font-ui); letter-spacing: 0.14em; text-transform: uppercase; text-anchor: middle; fill: var(--color-wood-900); stroke: var(--color-paper-50); stroke-width: 5; paint-order: stroke; stroke-linejoin: round; pointer-events: none; }

        /* ── spheres: the page's own paper, a thin rim in the family's tint,
              the number in ink. The one you are reading turns bronze. ── */
        .pg__orb { cursor: pointer; outline: none; }
        .pg__node { transition: opacity 0.25s; }
        .pg__canvas.has-focus .pg__node:not(.in-seq) { opacity: 0.6; }
        .pg__circle { fill: var(--pg-disc); stroke-width: 1.5; transition: fill 0.25s, stroke-width 0.25s; }
        .pg__circle-2 { fill: none; stroke-width: 1.5; pointer-events: none; transition: stroke-width 0.25s; }
        .pg__node.in-seq :is(.pg__circle, .pg__circle-2) { stroke-width: 2.25; }
        .pg__orb:hover .pg__circle { fill: color-mix(in oklab, var(--color-bronze-400) 20%, var(--color-paper-50)); }
        .pg__node.is-sel .pg__circle { fill: var(--color-action); stroke: var(--color-action) !important; }
        .pg__node.is-sel .pg__circle-2 { stroke: transparent !important; }
        .pg__node.is-sel .pg__gate { fill: var(--color-action-ink); }
        .pg__orb:focus-visible .pg__circle { stroke-width: 3.5; }
        .pg__gate { fill: var(--color-wood-900); font-family: var(--font-display); font-weight: 600; letter-spacing: 0.02em; text-anchor: middle; pointer-events: none; font-variant-numeric: lining-nums tabular-nums; }
        .pg__label-fo { overflow: visible; pointer-events: none; }
        .pg__label { display: flex; height: 100%; justify-content: center; align-items: center; }
        .pg__label.is-left { justify-content: flex-start; }
        .pg__label.is-right { justify-content: flex-end; }
        .pg__name { display: inline-block; font-family: var(--font-display); font-size: 20px; font-weight: 500; color: var(--color-wood-900); white-space: nowrap; text-shadow: 0 0 3px var(--color-paper-50), 0 0 6px var(--color-paper-50), 0 0 9px var(--color-paper-50); }
        .pg--phone .pg__name { font-size: 21px; }
        .pg__node.is-sel .pg__name { color: var(--color-bronze-600); }

        /* ── the list: three quiet headings, eleven rows, hairlines only ── */
        .pg__list-view { display: grid; gap: var(--space-6); align-content: start; min-width: 0; }
        .pg__band-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--space-1) var(--space-3); width: 100%; padding: 0 0 var(--space-2); border: 0; border-bottom: 1px solid var(--pg-line); background: transparent; color: inherit; text-align: left; cursor: pointer; transition: border-color 0.2s; }
        .pg__band-head:hover, .pg__band-head.is-on { border-bottom-color: var(--color-bronze-400); }
        .pg__band-label { font-family: var(--font-brand); font-size: var(--text-label); letter-spacing: 0.26em; text-transform: uppercase; color: var(--color-bronze-600); }
        .pg__band-about { font-family: var(--font-reading); font-size: var(--text-caption); color: var(--color-wood-600); }
        .pg__list { list-style: none; padding: 0; margin: 0; }
        .pg__item { border-bottom: 1px solid var(--pg-line); transition: background 0.2s; }
        .pg__item.is-on { background: color-mix(in oklab, var(--color-bronze-400) 7%, transparent); }
        .pg__row { display: grid; grid-template-columns: auto minmax(0, auto) minmax(0, 1fr) auto; align-items: baseline; gap: var(--space-3); width: 100%; min-block-size: calc(var(--control-h) + var(--space-3)); padding: 0 var(--space-2); border: 0; background: transparent; color: inherit; text-align: left; cursor: pointer; }
        .pg__row-dot { width: 9px; aspect-ratio: 1; border-radius: 50%; border: 1.5px solid; align-self: center; }
        .pg__row-name { font-family: var(--font-display); font-size: var(--text-card-title); color: var(--color-wood-900); white-space: nowrap; }
        .pg__item.is-open .pg__row-name { color: var(--color-bronze-600); }
        .pg__row-art { font-family: var(--font-reading); font-size: var(--text-caption); color: var(--color-wood-600); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .pg__row-gate { font-family: var(--font-ui); font-size: var(--text-label); letter-spacing: 0.12em; color: var(--color-bronze-600); font-variant-numeric: tabular-nums; }
        .pg__row-more { display: grid; gap: var(--space-3); padding: 0 var(--space-2) var(--space-4) calc(var(--space-2) + 9px + var(--space-3)); }

        /* ── one position's reading (inside its row, or in the phone sheet) ── */
        .pg__detail-role { font-family: var(--font-reading); font-size: var(--text-body); line-height: var(--type-3-leading); color: var(--color-wood-800); margin: 0; }
        .pg__detail-key { margin: 0; font-family: var(--font-ui); font-size: var(--text-label); letter-spacing: 0.12em; text-transform: uppercase; color: var(--color-wood-600); }
        .pg__detail-triad { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-5); margin: 0; }
        .pg__detail-triad > div { display: flex; align-items: baseline; gap: var(--space-2); }
        .pg__detail-triad dt { font-family: var(--font-ui); font-size: var(--text-label); letter-spacing: 0.12em; text-transform: uppercase; color: var(--color-wood-600); }
        .pg__detail-triad dd { margin: 0; font-family: var(--font-reading); font-size: var(--text-caption); color: var(--color-wood-900); }
        .pg__connections { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--space-1) var(--space-3); }
        .pg__connections > span { font-family: var(--font-ui); font-size: var(--text-label); letter-spacing: 0.12em; text-transform: uppercase; color: var(--color-wood-600); }
        .pg__connections > div { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-4); }
        .pg__connections button { display: inline-flex; align-items: baseline; gap: var(--space-1); padding: 0; border: 0; background: transparent; cursor: pointer; font-family: var(--font-reading); font-size: var(--text-caption); color: var(--color-wood-900); }
        .pg__connections button:hover { color: var(--color-bronze-600); }
        .pg__connections button b { font-weight: 400; color: var(--color-bronze-600); }
        .pg__connections button i { font-style: normal; color: var(--color-wood-600); }
        .pg__connections button i::before { content: '· '; }
        .pg__detail-open { justify-self: start; padding: 0; border: 0; background: transparent; cursor: pointer; font-family: var(--font-ui); font-size: var(--text-label); letter-spacing: 0.14em; text-transform: uppercase; color: var(--color-bronze-600); }
        .pg__detail-open:hover { color: var(--color-wood-900); }

        /* The phone sheet. */
        .pg__detail { display: grid; gap: var(--space-3); padding: var(--space-4); border: 1px solid var(--pg-line); background: var(--color-paper-50); }
        .pg__detail-head { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-3); }
        .pg__detail-seq { font-family: var(--font-brand); font-size: var(--text-label); letter-spacing: 0.2em; text-transform: uppercase; color: var(--color-bronze-600); }
        .pg__detail-name { font-family: var(--font-display); font-size: var(--text-section-heading); font-weight: 500; line-height: var(--type-5-leading); color: var(--color-wood-900); margin: 0; }
        .pg__detail-close { flex: none; min-block-size: var(--control-h); border: 0; background: transparent; cursor: pointer; font-family: var(--font-ui); font-size: var(--text-caption); color: var(--color-wood-700); }

        .pg--phone .pg__detail { position: fixed; z-index: 75; inset: auto 0 0 0; max-block-size: 40dvh; overflow: auto; gap: var(--space-2); padding: var(--space-3) var(--space-4) var(--space-4); border-inline: 0; border-bottom: 0; border-top-color: var(--color-bronze-400); }
        .pg--phone .pg__detail .pg__detail-name { font-size: var(--text-card-title); line-height: var(--type-4-leading); }
        .pg--phone .pg__detail .pg__detail-role { font-size: var(--text-caption); line-height: var(--type-2-leading); }
        .pg--phone .pg__canvas { width: 100vw; margin-inline: calc(50% - 50vw); scroll-margin-top: calc(var(--nav-height, 0px) + var(--space-2)); }

        @media (max-width: 879px) {
          .pg__connections button, .pg__detail-open { min-block-size: var(--control-h); }
          .pg__connections > div { gap: 0 var(--space-4); }
          .pg__row { grid-template-columns: auto minmax(0, 1fr) auto; grid-template-areas: "dot name gate" ". art art"; row-gap: 0; align-content: center; padding-block: var(--space-2); }
          .pg__row-dot { grid-area: dot; }
          .pg__row-name { grid-area: name; }
          .pg__row-gate { grid-area: gate; }
          .pg__row-art { grid-area: art; }
          .pg__zoom { justify-content: center; }
        }

        @media (min-width: 880px) {
          .pg__work { grid-template-columns: minmax(0, 1.1fr) minmax(22rem, 0.9fr); gap: var(--space-7); align-items: start; }
          .pg__canvas { position: sticky; top: calc(var(--nav-height, 0px) + var(--space-4)); }
          .pg__svg { max-block-size: max(28rem, calc(100svh - var(--nav-height, 0px) - 7rem)); }
        }

        @media (prefers-reduced-motion: reduce) {
          .pg__circle, .pg__circle-2, .pg__channel, .pg__node, .pg__item { transition: none; }
        }
      `}</style>
    </div>
  );
};

export default ProfileGraph;
