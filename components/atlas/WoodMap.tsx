/**
 * The wooden map: the Atlas's second view, beside the globe.
 *
 * A flat map of the world carved into a walnut panel. Land stands in a warmer
 * wood with growth rings following the coasts; each place that holds a piece
 * is a brass pin; a brass thread is inlaid from the studio in Bali to every
 * piece a keeper has taken home. It reads the same nodes as the globe, so the
 * two views never disagree. Nothing here is a claim the record does not make:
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
  nodes: GlobeNode[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onBackgroundClick?: () => void;
  /** Where the selected pin sits inside the stage, for the reading card's leader. */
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

const v = (name: string) => `var(--color-woodmap-${name})`;

interface Pin {
  node: GlobeNode;
  x: number;
  y: number;
  studio: boolean;
  count: number;
}

export default function WoodMap({
  nodes,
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

  const geo = useMemo(() => {
    if (width < 50 || height < 50) return null;
    const padX = Math.max(18, width * 0.05);
    const top = compact ? 28 : Math.max(64, height * 0.11);
    const bottom = compact ? height * 0.3 : Math.max(96, height * 0.14);
    const projection = geoEqualEarth()
      .rotate([-CENTRAL_MERIDIAN, 0])
      .fitExtent([[padX, top], [width - padX, height - bottom]], SPHERE);
    const path = geoPath(projection);
    return {
      projection,
      land: path(LAND) ?? '',
      sphere: path(SPHERE) ?? '',
      graticule: path(geoGraticule().step([30, 30])()) ?? '',
    };
  }, [width, height, compact]);

  const pins: Pin[] = useMemo(() => {
    if (!geo) return [];
    const out: Pin[] = [];
    for (const node of nodes) {
      if (!Number.isFinite(node.lat) || !Number.isFinite(node.lng)) continue;
      const p = geo.projection([node.lng, node.lat]);
      if (!p) continue;
      out.push({
        node,
        x: p[0],
        y: p[1],
        studio: node.cityId === STUDIO_CITY_ID,
        count: node.count ?? 1,
      });
    }
    // Draw the studio last so its pin sits on top of the threads that leave it.
    return out.sort((a, b) => Number(a.studio) - Number(b.studio));
  }, [geo, nodes]);

  const studio = pins.find((p) => p.studio) ?? null;

  /* A brass thread from the studio to each piece a keeper has taken home.
     Drawn as a shallow arc in the panel's own plane, so it never breaks at
     the edge of the map the way a true great circle would. */
  const threads = useMemo(() => {
    if (!studio) return [];
    return pins
      .filter((p) => !p.studio && p.node.status === 'placed')
      .map((p) => {
        const dx = p.x - studio.x;
        const dy = p.y - studio.y;
        const dist = Math.hypot(dx, dy) || 1;
        const lift = Math.min(dist * 0.22, height * 0.2);
        // Bow every thread upward, like strings rising from one peg.
        const side = dx >= 0 ? -1 : 1;
        const cx = studio.x + dx / 2 + (dy / dist) * lift * side * -1;
        const cy = studio.y + dy / 2 - Math.abs(dx / dist) * lift;
        return { id: p.node.id, d: `M${studio.x} ${studio.y}Q${cx} ${cy} ${p.x} ${p.y}` };
      });
  }, [pins, studio, height]);

  /* Open with Bali in view; follow the selected pin when one is chosen. */
  const anchor = pins.find((p) => p.node.id === selectedId) ?? studio;
  const anchorX = anchor?.x ?? null;
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || anchorX === null || width <= box.w) return;
    el.scrollTo({ left: anchorX - box.w / 2, behavior: reducedMotion ? 'auto' : 'smooth' });
  }, [anchorX, width, box.w, reducedMotion]);

  const selected = pins.find((p) => p.node.id === selectedId) ?? null;
  const selX = selected?.x ?? null;
  const selY = selected?.y ?? null;
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || selX === null || selY === null || !onMarkerScreenPos) return;
    const report = () => onMarkerScreenPos({ x: selX - el.scrollLeft, y: selY });
    report();
    el.addEventListener('scroll', report, { passive: true });
    return () => el.removeEventListener('scroll', report);
  }, [selX, selY, onMarkerScreenPos, box.w]);

  const id = (name: string) => `${name}-${uid}`;
  const url = (name: string) => `url(#${id(name)})`;

  return (
    <div
      ref={scrollRef}
      data-testid="atlas-wood-map"
      className={`overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] ${className ?? ''}`}
      style={{ background: v('panel-deep') }}
    >
      {geo && (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="group"
          aria-label="Map of the world carved in wood, with a brass pin wherever a piece rests"
          className="block select-none"
          onClick={() => onBackgroundClick?.()}
        >
          <defs>
            {/* Long, straight grain for the walnut panel. */}
            <filter id={id('grain')} x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.0035 0.11" numOctaves="3" seed="11" />
              <feColorMatrix values="0 0 0 0 0.05  0 0 0 0 0.027  0 0 0 0 0.012  0.9 0.5 0 0 -0.42" />
            </filter>
            {/* A tighter, wavier grain for the land's wood. */}
            <filter id={id('grain-land')} x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.006 0.16" numOctaves="2" seed="4" />
              <feColorMatrix values="0 0 0 0 0.23  0 0 0 0 0.125  0 0 0 0 0.047  1.5 0.5 0 0 -0.62" />
            </filter>
            {/* Growth rings: the land's edge, softened, then cut into bands. */}
            <filter id={id('rings')} x="-4%" y="-6%" width="108%" height="112%">
              <feGaussianBlur stdDeviation={Math.max(4, width / 190)} />
              <feComponentTransfer>
                <feFuncA type="discrete" tableValues="0 0 0.95 0.1 0.62 0.08 0.52 0.06 0.42 0.05 0.32 0.04 0.22 0" />
              </feComponentTransfer>
            </filter>
            {/* The older, wider rings toward the heart of each continent. */}
            <filter id={id('rings-deep')} x="-4%" y="-6%" width="108%" height="112%">
              <feGaussianBlur stdDeviation={Math.max(10, width / 60)} />
              <feComponentTransfer>
                <feFuncA type="discrete" tableValues="0 0 0 0 0 0 0 0 0.3 0.03 0.26 0.03 0.22 0.03 0.18 0.03 0.14 0" />
              </feComponentTransfer>
            </filter>
            <filter id={id('soft')} x="-10%" y="-10%" width="120%" height="120%">
              <feGaussianBlur stdDeviation="3.2" />
            </filter>
            <filter id={id('glow')} x="-200%" y="-200%" width="500%" height="500%">
              <feGaussianBlur stdDeviation="7" />
            </filter>
            <clipPath id={id('land-clip')}>
              <path d={geo.land} />
            </clipPath>
            <clipPath id={id('sphere-clip')}>
              <path d={geo.sphere} />
            </clipPath>
            <radialGradient id={id('brass')} cx="0.36" cy="0.3" r="0.8">
              <stop offset="0" style={{ stopColor: v('brass-hi') }} />
              <stop offset="0.42" style={{ stopColor: v('brass') }} />
              <stop offset="1" style={{ stopColor: v('brass-lo') }} />
            </radialGradient>
            <radialGradient id={id('ember')} cx="0.36" cy="0.3" r="0.8">
              <stop offset="0" style={{ stopColor: v('brass') }} />
              <stop offset="0.5" style={{ stopColor: v('ember') }} />
              <stop offset="1" style={{ stopColor: v('ring') }} />
            </radialGradient>
            <radialGradient id={id('kept')} cx="0.36" cy="0.3" r="0.8">
              <stop offset="0" style={{ stopColor: v('brass-hi') }} />
              <stop offset="0.5" style={{ stopColor: 'var(--color-atlas-kept)' }} />
              <stop offset="1" style={{ stopColor: v('ring') }} />
            </radialGradient>
            <radialGradient id={id('vignette')} cx="0.5" cy="0.46" r="0.75">
              <stop offset="0.55" style={{ stopColor: v('panel-deep'), stopOpacity: 0 }} />
              <stop offset="1" style={{ stopColor: v('panel-deep'), stopOpacity: 0.85 }} />
            </radialGradient>
            <linearGradient id={id('sheen')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" style={{ stopColor: v('land-lit'), stopOpacity: 0.55 }} />
              <stop offset="0.6" style={{ stopColor: v('land-lit'), stopOpacity: 0 }} />
            </linearGradient>
            <style>{`
              @keyframes woodmap-inlay-${uid} { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
              .woodmap-thread-${uid} { stroke-dasharray: 1; animation: woodmap-inlay-${uid} 1600ms ease-out both; }
              @media (prefers-reduced-motion: reduce) { .woodmap-thread-${uid} { animation: none; } }
            `}</style>
          </defs>

          {/* The panel: walnut, its grain, and a darkened rim. */}
          <rect width={width} height={height} style={{ fill: v('panel') }} />
          <rect width={width} height={height} filter={url('grain')} />

          {/* The sea is routed a little deeper inside the map's outline. */}
          <path d={geo.sphere} style={{ fill: v('panel-deep') }} opacity="0.34" />
          <path d={geo.graticule} fill="none" style={{ stroke: v('grain') }} strokeWidth="1" opacity="0.5" />
          <path
            d={geo.graticule}
            fill="none"
            style={{ stroke: v('land-lit') }}
            strokeWidth="0.5"
            opacity="0.1"
            transform="translate(0.7 0.9)"
          />

          {/* The land: a shadow where it stands proud of the sea, its own
              wood and grain, the rings, and a lit upper edge. */}
          <g clipPath={url('sphere-clip')}>
            <path d={geo.land} style={{ fill: v('panel-deep') }} filter={url('soft')} transform="translate(2.5 4)" opacity="0.9" />
            <path d={geo.land} style={{ fill: v('land') }} />
            <g clipPath={url('land-clip')}>
              <rect width={width} height={height} filter={url('grain-land')} opacity="0.85" />
              <rect width={width} height={height} fill={url('sheen')} />
            </g>
            <g filter={url('rings-deep')} clipPath={url('land-clip')}>
              <path d={geo.land} style={{ fill: v('ring') }} />
            </g>
            <g filter={url('rings')}>
              <path d={geo.land} style={{ fill: v('ring') }} />
            </g>
            <path
              d={geo.land}
              fill="none"
              style={{ stroke: v('land-lit') }}
              strokeWidth="0.9"
              opacity="0.75"
              transform="translate(-0.6 -0.8)"
              clipPath={url('land-clip')}
            />
          </g>
          <path d={geo.sphere} fill="none" style={{ stroke: v('brass-lo') }} strokeWidth="1.2" opacity="0.7" />
          <rect width={width} height={height} fill={url('vignette')} pointerEvents="none" />

          {/* Brass inlay: one thread from the studio to each placed piece. */}
          <g fill="none" strokeLinecap="round" pointerEvents="none">
            {threads.map((t) => (
              <g key={t.id} data-thread={t.id}>
                <path d={t.d} style={{ stroke: v('panel-deep') }} strokeWidth="3" opacity="0.7" transform="translate(0.8 1.2)" />
                <path
                  d={t.d}
                  pathLength={1}
                  className={reducedMotion ? undefined : `woodmap-thread-${uid}`}
                  style={{ stroke: v('brass') }}
                  strokeWidth="1.6"
                />
                <path
                  d={t.d}
                  pathLength={1}
                  className={reducedMotion ? undefined : `woodmap-thread-${uid}`}
                  style={{ stroke: v('brass-hi') }}
                  strokeWidth="0.5"
                  opacity="0.8"
                  transform="translate(-0.3 -0.4)"
                />
              </g>
            ))}
          </g>

          {/* Pins. */}
          {pins.map((p) => {
            const isSel = p.node.id === selectedId;
            const lit = p.node.status === 'placed';
            const r = p.studio ? 9 : lit ? 5.5 : 4.5;
            const fill = p.node.status === 'origin' || p.node.owned
              ? url('kept')
              : lit || p.studio
                ? url('brass')
                : url('ember');
            const name = p.node.label ?? 'A piece';
            const label = p.studio
              ? `The studio in Bali, ${p.count} ${p.count === 1 ? 'piece' : 'pieces'}`
              : p.count > 1
                ? `${name}, ${p.count} pieces`
                : name;
            return (
              <g
                key={p.node.id}
                data-pin={p.node.id}
                role="button"
                tabIndex={0}
                aria-label={label}
                aria-pressed={isSel}
                className="cursor-pointer outline-none"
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
                <circle cx={p.x} cy={p.y} r="22" fill="transparent" />
                {(lit || p.studio || isSel) && (
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={r * (isSel ? 3 : 2.2)}
                    style={{ fill: v('brass') }}
                    opacity={isSel ? 0.5 : 0.28}
                    filter={url('glow')}
                  />
                )}
                <circle cx={p.x + 1.2} cy={p.y + 2} r={r + 0.6} style={{ fill: v('panel-deep') }} opacity="0.8" />
                {p.studio && (
                  <>
                    <circle cx={p.x} cy={p.y} r={r + 7} fill="none" style={{ stroke: v('brass') }} strokeWidth="1.1" />
                    <circle cx={p.x} cy={p.y} r={r + 12} fill="none" style={{ stroke: v('brass') }} strokeWidth="0.5" opacity="0.6" />
                  </>
                )}
                <circle cx={p.x} cy={p.y} r={r} fill={fill} style={{ stroke: v('brass-lo') }} strokeWidth="0.8" />
                {isSel && (
                  <circle cx={p.x} cy={p.y} r={r + 4} fill="none" style={{ stroke: v('brass-hi') }} strokeWidth="1.2" />
                )}
                {(p.studio || p.count > 1 || isSel) && (
                  <g className="font-display text-body" pointerEvents="none">
                    <text x={p.x + r + (p.studio ? 18 : 9) + 0.8} y={p.y + 5.9} style={{ fill: v('panel-deep') }}>
                      {p.studio ? `Bali · ${p.count}` : p.count > 1 ? `${name} · ${p.count}` : name}
                    </text>
                    <text x={p.x + r + (p.studio ? 18 : 9)} y={p.y + 5} style={{ fill: v('brass-hi') }}>
                      {p.studio ? `Bali · ${p.count}` : p.count > 1 ? `${name} · ${p.count}` : name}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
