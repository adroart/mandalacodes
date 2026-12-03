/**
 * The wooden map: the Atlas's second view, beside the globe.
 *
 * A flat map of the world carved into a walnut panel. Land stands in a warmer
 * wood with hairline growth rings following the coasts. Every piece is its
 * own small light, as on the globe: gold once a keeper has lit it, copper
 * while it waits, sage when it is the visitor's own, a little larger for a
 * larger work. Pieces in one place gather into a seed head. A hairline of
 * brass runs from the studio in Bali to each piece a keeper has taken home.
 * It reads the same nodes as the globe, so the two views never disagree, and
 * a thread is drawn only to a placed piece.
 *
 * Every colour is a role from src/theme.css (--color-woodmap-*).
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { geoEqualEarth, geoGraticule, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import landTopology from 'world-atlas/land-110m.json';
import type { GlobeNode } from './Globe';
import { STUDIO_CITY_ID } from '../../data/cities';

export interface WoodMapProps {
  /** One node per place (the globe's city clusters). */
  nodes: GlobeNode[];
  /** One node per piece, so each can be drawn as its own light. */
  pieces?: GlobeNode[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onBackgroundClick?: () => void;
  /** Where the selected place sits inside the stage, for the reading card's leader. */
  onMarkerScreenPos?: (pos: { x: number; y: number }) => void;
  /** True on a phone: leaves room for the caption band under the map. */
  compact?: boolean;
  reducedMotion?: boolean;
  className?: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const topo = landTopology as any;
const LAND = feature(topo, topo.objects.land);
const SPHERE = { type: 'Sphere' } as const;
/* The map is cut in the mid Atlantic so Bali sits near the middle and no
   continent is split. */
const CENTRAL_MERIDIAN = 150;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
/* A place's lights never spread wider than this, however many gather there. */
const HEAD_MAX_RADIUS = 24;
const MAX_ZOOM = 5;

const v = (name: string) => `var(--color-woodmap-${name})`;

type Tone = 'lit' | 'waiting' | 'kept';
interface Dot { dx: number; dy: number; r: number; tone: Tone }
interface Place {
  node: GlobeNode;
  x: number;
  y: number;
  studio: boolean;
  count: number;
  radius: number;
  dots: Dot[];
  lit: boolean;
}

const toneOf = (n: GlobeNode): Tone =>
  n.status === 'origin' || n.owned || n.yours ? 'kept' : n.status === 'placed' ? 'lit' : 'waiting';
const CORE: Record<NonNullable<GlobeNode['sizeBand']>, number> = { small: 1.25, medium: 1.6, large: 2.1 };
const TONE_ORDER: Record<Tone, number> = { kept: 0, lit: 1, waiting: 2 };

/** Lay a place's pieces out as a seed head: the lit ones at the heart. */
function seedHead(members: GlobeNode[]): { dots: Dot[]; radius: number } {
  const sorted = [...members].sort((a, b) => TONE_ORDER[toneOf(a)] - TONE_ORDER[toneOf(b)]);
  const n = sorted.length;
  if (n === 1) {
    const r = (sorted[0].sizeBand ? CORE[sorted[0].sizeBand] : 1.6) + 0.9;
    return { dots: [{ dx: 0, dy: 0, r, tone: toneOf(sorted[0]) }], radius: r };
  }
  const step = Math.min(4.2, HEAD_MAX_RADIUS / Math.sqrt(n));
  const shrink = Math.min(1, step / 3.6);
  const dots = sorted.map((m, i) => {
    const rad = step * Math.sqrt(i + 0.35);
    const a = i * GOLDEN_ANGLE;
    return {
      dx: rad * Math.cos(a),
      dy: rad * Math.sin(a),
      r: Math.max(0.55, (m.sizeBand ? CORE[m.sizeBand] : 1.5) * shrink),
      tone: toneOf(m),
    };
  });
  return { dots, radius: step * Math.sqrt(n) + 1 };
}

export default function WoodMap({
  nodes,
  pieces,
  selectedId,
  onSelect,
  onBackgroundClick,
  onMarkerScreenPos,
  compact = false,
  reducedMotion = false,
  className,
}: WoodMapProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  /* Zoom scales the whole panel; the point under the fingers or the pointer
     stays where it is. The panel is resized and scrolled by hand in the same
     breath, because a pinch sends moves faster than React renders and each
     one must read the scroll the last one set; state then catches up. */
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const baseSize = useRef({ width: 0, height: 0 });
  const zoomAt = React.useCallback((next: number, clientX?: number, clientY?: number) => {
    const el = scrollRef.current;
    const svg = svgRef.current;
    if (!el || !svg) return;
    const z = Math.min(MAX_ZOOM, Math.max(1, next));
    const from = zoomRef.current;
    if (z === from) return;
    const rect = el.getBoundingClientRect();
    const px = clientX === undefined ? el.clientWidth / 2 : clientX - rect.left;
    const py = clientY === undefined ? el.clientHeight / 2 : clientY - rect.top;
    const cx = (el.scrollLeft + px) / from;
    const cy = (el.scrollTop + py) / from;
    svg.setAttribute('width', String(baseSize.current.width * z));
    svg.setAttribute('height', String(baseSize.current.height * z));
    el.style.overflowY = z > 1 ? 'auto' : 'hidden';
    el.scrollTo({ left: cx * z - px, top: cy * z - py, behavior: 'instant' });
    zoomRef.current = z;
    setZoom(z);
  }, []);

  /* Two fingers pinch; a trackpad pinch (or ctrl and the wheel) does the same.
     A plain wheel is left alone so the page still scrolls. */
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoomAt(zoomRef.current * Math.exp(-e.deltaY * 0.012), e.clientX, e.clientY);
    };
    let pinch: { dist: number; zoom: number } | null = null;
    const span = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) pinch = { dist: span(e.touches), zoom: zoomRef.current };
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const t = e.touches;
      zoomAt(pinch.zoom * (span(t) / pinch.dist), (t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2);
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch = null;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [zoomAt]);
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, '');

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* On a tall, narrow stage the whole world would be too small to read, so
     the panel is wider than the screen and slides sideways under a finger. */
  const width = Math.max(box.w, Math.min(box.h * 1.55, box.w * 2.6));
  const height = box.h;
  baseSize.current = { width, height };

  const geo = useMemo(() => {
    if (width < 50 || height < 50) return null;
    const padX = Math.max(18, width * 0.05);
    const top = compact ? 28 : Math.max(64, height * 0.11);
    const bottom = compact ? height * 0.3 : Math.max(96, height * 0.14);
    const projection = geoEqualEarth()
      .rotate([-CENTRAL_MERIDIAN, 0])
      .fitExtent([[padX, top], [width - padX, height - bottom]], SPHERE);
    const path = geoPath(projection);
    const line = (coords: [number, number][]) => path({ type: 'LineString', coordinates: coords }) ?? '';
    const parallel = (lat: number) =>
      line(Array.from({ length: 73 }, (_, i) => [-180 + CENTRAL_MERIDIAN + 0.01 + i * (359.98 / 72), lat] as [number, number]));
    return {
      projection,
      land: path(LAND) ?? '',
      sphere: path(SPHERE) ?? '',
      // A fine net every fifteen degrees, and the five named parallels.
      net: path(geoGraticule().step([15, 15])()) ?? '',
      equator: parallel(0),
      tropics: [23.44, -23.44, 66.56, -66.56].map(parallel).join(''),
    };
  }, [width, height, compact]);

  const places: Place[] = useMemo(() => {
    if (!geo) return [];
    const byId = new Map((pieces ?? []).map((n) => [n.id, n]));
    const out: Place[] = [];
    for (const node of nodes) {
      if (!Number.isFinite(node.lat) || !Number.isFinite(node.lng)) continue;
      const p = geo.projection([node.lng, node.lat]);
      if (!p) continue;
      const found = (node.memberKeys ?? [])
        .map((k) => byId.get(k))
        .filter((m): m is GlobeNode => !!m);
      const members = found.length > 0 ? found : [node];
      const { dots, radius } = seedHead(members);
      out.push({
        node,
        x: p[0],
        y: p[1],
        studio: node.cityId === STUDIO_CITY_ID,
        count: node.count ?? members.length,
        radius,
        dots,
        lit: dots.some((d) => d.tone !== 'waiting'),
      });
    }
    return out;
  }, [geo, nodes, pieces]);

  const studio = places.find((p) => p.studio) ?? null;

  /* A hairline of brass from the studio to each piece a keeper has taken
     home. Drawn as a shallow arc in the panel's own plane, so it never
     breaks at the edge of the map the way a true great circle would. */
  const threads = useMemo(() => {
    if (!studio) return [];
    return places
      .filter((p) => !p.studio && p.node.status === 'placed')
      .map((p) => {
        const dx = p.x - studio.x;
        const dy = p.y - studio.y;
        const dist = Math.hypot(dx, dy) || 1;
        const lift = Math.min(dist * 0.18, height * 0.16);
        // Every thread bows the same way, upward, like strings from one peg.
        const nx = dy / dist;
        const ny = -dx / dist;
        const up = ny <= 0 ? 1 : -1;
        const cx = studio.x + dx / 2 + nx * lift * up;
        const cy = studio.y + dy / 2 + ny * lift * up;
        return { id: p.node.id, d: `M${studio.x} ${studio.y}Q${cx} ${cy} ${p.x} ${p.y}` };
      });
  }, [places, studio, height]);

  /* Open with Bali in view; follow the selected place when one is chosen. */
  const selected = places.find((p) => p.node.id === selectedId) ?? null;
  const anchorX = (selected ?? studio)?.x ?? null;
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || anchorX === null || width * zoomRef.current <= box.w) return;
    if (zoomRef.current > 1 && !selected) return;
    el.scrollTo({ left: anchorX * zoomRef.current - box.w / 2, behavior: reducedMotion ? 'auto' : 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchorX, width, box.w, reducedMotion]);

  const selX = selected?.x ?? null;
  const selY = selected?.y ?? null;
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || selX === null || selY === null || !onMarkerScreenPos) return;
    const report = () => onMarkerScreenPos({ x: selX * zoom - el.scrollLeft, y: selY * zoom - el.scrollTop });
    report();
    el.addEventListener('scroll', report, { passive: true });
    return () => el.removeEventListener('scroll', report);
  }, [selX, selY, onMarkerScreenPos, box.w, zoom]);

  const id = (name: string) => `${name}-${uid}`;
  const url = (name: string) => `url(#${id(name)})`;
  const toneFill: Record<Tone, string> = {
    lit: v('brass-hi'),
    waiting: v('ember'),
    kept: 'var(--color-atlas-kept)',
  };
  const toneGlow: Record<Tone, string> = { lit: v('brass'), waiting: v('ember'), kept: 'var(--color-atlas-kept)' };

  return (
    <div className={`relative ${className ?? ''}`}>
    <div
      ref={scrollRef}
      data-testid="atlas-wood-map"
      data-zoom={zoom.toFixed(2)}
      className="h-full w-full overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
      style={{ background: v('panel-deep'), overflowY: zoom > 1 ? 'auto' : 'hidden' }}
    >
      {geo && (
        <svg
          ref={svgRef}
          width={width * zoom}
          height={height * zoom}
          viewBox={`0 0 ${width} ${height}`}
          role="group"
          aria-label="Map of the world carved in wood, with a small light for every piece"
          className="block select-none"
          // No transition on the panel's size: a zoom step must lay out at once.
          style={{ transition: 'none' }}
          onClick={() => onBackgroundClick?.()}
          onDoubleClick={(e) => zoomAt(zoomRef.current * 1.8, e.clientX, e.clientY)}
        >
          <defs>
            {/* Long, straight grain for the walnut panel. */}
            <filter id={id('grain')} x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.0035 0.14" numOctaves="4" seed="11" />
              <feColorMatrix values="0 0 0 0 0.05  0 0 0 0 0.027  0 0 0 0 0.012  0.8 0.45 0 0 -0.4" />
            </filter>
            {/* A finer, quieter grain for the land's wood. */}
            <filter id={id('grain-land')} x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.008 0.3" numOctaves="3" seed="4" />
              <feColorMatrix values="0 0 0 0 0.2  0 0 0 0 0.11  0 0 0 0 0.04  1.2 0.4 0 0 -0.6" />
            </filter>
            {/* Growth rings: the land's edge, softened, then cut into many
                hairlines, close at the coast and wider toward the heart. */}
            <filter id={id('rings')} x="-4%" y="-6%" width="108%" height="112%">
              <feGaussianBlur stdDeviation={Math.max(6, width / 110)} />
              <feComponentTransfer>
                <feFuncA
                  type="discrete"
                  tableValues="0 0 0 0 0 0 0 0 0 0 0 0.55 0 0 0.5 0 0 0.45 0 0 0.4 0 0 0 0.36 0 0 0 0.32 0 0 0 0.28 0 0 0 0 0.24 0 0 0 0 0.2 0 0 0 0 0 0.16 0 0 0 0 0 0"
                />
              </feComponentTransfer>
            </filter>
            <filter id={id('soft')} x="-10%" y="-10%" width="120%" height="120%">
              <feGaussianBlur stdDeviation="2.4" />
            </filter>
            <filter id={id('halo')} x="-300%" y="-300%" width="700%" height="700%">
              <feGaussianBlur stdDeviation="3.2" />
            </filter>
            <filter id={id('bloom')} x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="9" />
            </filter>
            <clipPath id={id('land-clip')}>
              <path d={geo.land} />
            </clipPath>
            <clipPath id={id('sphere-clip')}>
              <path d={geo.sphere} />
            </clipPath>
            {/* The wood's pores: a fine stipple, as on an engraver's plate. */}
            <pattern id={id('pores')} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
              <circle cx="1.2" cy="1.2" r="0.45" style={{ fill: v('ring') }} />
              <circle cx="3.7" cy="3.7" r="0.35" style={{ fill: v('land-lit') }} />
            </pattern>
            <radialGradient id={id('vignette')} cx="0.5" cy="0.46" r="0.75">
              <stop offset="0.55" style={{ stopColor: v('panel-deep'), stopOpacity: 0 }} />
              <stop offset="1" style={{ stopColor: v('panel-deep'), stopOpacity: 0.85 }} />
            </radialGradient>
            <style>{`
              @keyframes woodmap-inlay-${uid} { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
              @keyframes woodmap-breathe-${uid} { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
              .woodmap-thread-${uid} { stroke-dasharray: 1; animation: woodmap-inlay-${uid} 1800ms ease-out both; }
              .woodmap-breathe-${uid} { animation: woodmap-breathe-${uid} 5200ms ease-in-out infinite; }
              @media (prefers-reduced-motion: reduce) {
                .woodmap-thread-${uid}, .woodmap-breathe-${uid} { animation: none; }
              }
            `}</style>
          </defs>

          {/* The panel: walnut and its grain. */}
          <rect width={width} height={height} style={{ fill: v('panel') }} />
          <rect width={width} height={height} filter={url('grain')} />

          {/* The sea is routed a little deeper inside the map's outline, and
              ruled with a fine net: each line a dark cut with a lit lip. */}
          <path d={geo.sphere} style={{ fill: v('panel-deep') }} opacity="0.3" />
          <g fill="none" clipPath={url('sphere-clip')}>
            <path d={geo.net} style={{ stroke: v('grain') }} strokeWidth="0.6" opacity="0.7" />
            <path d={geo.net} style={{ stroke: v('land-lit') }} strokeWidth="0.3" opacity="0.22" transform="translate(0.5 0.6)" />
            <path d={geo.tropics} style={{ stroke: v('brass') }} strokeWidth="0.4" opacity="0.28" strokeDasharray="1 5" />
            <path d={geo.equator} style={{ stroke: v('brass') }} strokeWidth="0.5" opacity="0.4" />
          </g>

          {/* The land: a low shadow where it stands proud of the sea, its own
              wood, grain and pores, hairline rings, and a lit upper edge. */}
          <g clipPath={url('sphere-clip')}>
            <path d={geo.land} style={{ fill: v('panel-deep') }} filter={url('soft')} transform="translate(1.6 2.4)" opacity="0.85" />
            <path d={geo.land} style={{ fill: v('land') }} />
            <g clipPath={url('land-clip')}>
              <rect width={width} height={height} filter={url('grain-land')} opacity="0.8" />
              <rect width={width} height={height} fill={url('pores')} opacity="0.35" />
              <g filter={url('rings')}>
                <path d={geo.land} style={{ fill: v('ring') }} />
              </g>
              <path d={geo.net} fill="none" style={{ stroke: v('ring') }} strokeWidth="0.4" opacity="0.35" />
            </g>
            <path d={geo.land} fill="none" style={{ stroke: v('ring') }} strokeWidth="0.8" opacity="0.9" />
            <path
              d={geo.land}
              fill="none"
              style={{ stroke: v('land-lit') }}
              strokeWidth="0.5"
              opacity="0.7"
              transform="translate(-0.5 -0.7)"
              clipPath={url('land-clip')}
            />
          </g>

          {/* The neatline: a double rule around the world. */}
          <path d={geo.sphere} fill="none" style={{ stroke: v('brass') }} strokeWidth="0.6" opacity="0.55" />
          <path d={geo.sphere} fill="none" style={{ stroke: v('brass-lo') }} strokeWidth="3" opacity="0.25" />
          <rect width={width} height={height} fill={url('vignette')} pointerEvents="none" />

          {/* Brass hairlines: one from the studio to each placed piece. */}
          <g fill="none" strokeLinecap="round" pointerEvents="none">
            {threads.map((t) => (
              <g key={t.id} data-thread={t.id}>
                <path d={t.d} style={{ stroke: v('brass') }} strokeWidth="2.4" opacity="0.14" filter={url('soft')} />
                <path
                  d={t.d}
                  pathLength={1}
                  className={reducedMotion ? undefined : `woodmap-thread-${uid}`}
                  style={{ stroke: v('brass') }}
                  strokeWidth="0.7"
                  opacity="0.85"
                />
              </g>
            ))}
          </g>

          {/* The lights: every piece its own, gathered by place. */}
          {places.map((p) => {
            const isSel = p.node.id === selectedId;
            const name = p.node.label ?? 'A piece';
            const label = p.count > 1 ? `${name}, ${p.count} pieces` : name;
            return (
              <g
                key={p.node.id}
                data-pin={p.node.id}
                role="button"
                tabIndex={0}
                aria-label={label}
                aria-pressed={isSel}
                className="cursor-pointer outline-none"
                transform={`translate(${p.x} ${p.y})`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(p.node.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(p.node.id);
                  }
                }}
              >
                <circle r={Math.max(22, p.radius + 8)} fill="transparent" />
                {/* One soft breath of light under the whole gathering. */}
                <circle
                  r={p.radius + 6}
                  className={reducedMotion ? undefined : `woodmap-breathe-${uid}`}
                  style={{ fill: p.lit ? v('brass') : v('ember') }}
                  opacity={isSel ? 0.5 : p.lit ? 0.34 : 0.1}
                  filter={url('bloom')}
                />
                <g filter={url('halo')}>
                  {p.dots.map((d, i) => (
                    <circle
                      key={i}
                      cx={d.dx}
                      cy={d.dy}
                      r={d.r * (d.tone === 'waiting' ? 1.3 : 2.4)}
                      style={{ fill: toneGlow[d.tone] }}
                      opacity={d.tone === 'waiting' ? 0.35 : 0.85}
                    />
                  ))}
                </g>
                {p.dots.map((d, i) => (
                  <circle key={i} data-tone={d.tone} cx={d.dx} cy={d.dy} r={d.r} style={{ fill: toneFill[d.tone] }} />
                ))}
                {isSel && (
                  <>
                    <circle r={p.radius + 7} fill="none" style={{ stroke: v('brass-hi') }} strokeWidth="0.7" />
                    <circle r={p.radius + 11} fill="none" style={{ stroke: v('brass') }} strokeWidth="0.4" opacity="0.6" />
                  </>
                )}
              </g>
            );
          })}
        </svg>
      )}
    </div>
      {/* Closer and further: the same as a pinch, for a mouse or a keyboard. */}
      <div className="absolute left-4 top-1/2 flex -translate-y-1/2 flex-col gap-2 sm:left-8">
        {([['Zoom in', '+', 1.6, zoom >= MAX_ZOOM], ['Zoom out', '\u2212', 1 / 1.6, zoom <= 1]] as const).map(
          ([name, sign, factor, off]) => (
            <button
              key={name}
              type="button"
              aria-label={name}
              disabled={off}
              onClick={() => zoomAt(zoomRef.current * factor)}
              className="h-11 w-11 border border-atlas-gold/30 bg-atlas-night/70 font-display text-card-title text-ink-soft transition-colors hover:border-atlas-gold hover:text-atlas-gold disabled:opacity-30"
            >
              {sign}
            </button>
          ),
        )}
      </div>
    </div>
  );
}
