import React, { useEffect, useState } from 'react';

/**
 * Shared artwork image with a graceful fallback, extracted from PiecePage's
 * certificate plate (PiecePage.tsx:328-347). A missing image (no coverImage
 * on record) or a failed image load never shows raw alt text on a black box
 * or a browser's broken-image glyph: both render the same warm plate, the
 * piece's title over a plain "No photograph yet".
 *
 * Three shapes, matching the two places it is used:
 *   - 'square' (default): PiecePage's certificate plate, the image at its
 *     natural size, the fallback a centered square.
 *   - 'cover': a full-bleed band that fills its parent edge to edge, PieceHUD's
 *     artwork strip. The parent must be positioned (relative/absolute
 *     context) and sized; this fills it.
 */

export interface ArtworkPlateProps {
  src: string | null | undefined;
  /** Smaller served sizes of the same picture, so a phone does not fetch the
      desktop one. Goes with `sizes`. */
  srcSet?: string;
  sizes?: string;
  alt: string;
  /** Shown when there is no image or it fails to load. Defaults to `alt`; pass
      an empty string where the title already stands beside the picture. */
  title?: string;
  /** 'band' is a square plate that closes to a slim band with no photograph,
      so a page never opens on a large empty frame. */
  aspect?: 'square' | 'band' | 'cover';
  className?: string;
  imgClassName?: string;
  imgStyle?: React.CSSProperties;
  loading?: 'eager' | 'lazy';
}

const ArtworkPlate: React.FC<ArtworkPlateProps> = ({
  src,
  srcSet,
  sizes,
  alt,
  title,
  aspect = 'square',
  className = '',
  imgClassName = '',
  imgStyle,
  loading = 'lazy',
}) => {
  const [failed, setFailed] = useState(false);
  // A new src (a different piece, or edition) deserves a fresh attempt.
  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showImage = !!src && !failed;
  const fallbackTitle = title ?? alt;

  if (showImage) {
    return (
      <img
        srcSet={srcSet}
        sizes={sizes}
        src={src as string}
        alt={alt}
        loading={loading}
        onError={() => setFailed(true)}
        style={imgStyle}
        className={
          aspect === 'cover'
            ? `absolute inset-0 h-full w-full object-cover ${imgClassName} ${className}`.trim()
            : `w-full h-auto block ${imgClassName} ${className}`.trim()
        }
      />
    );
  }

  /* No photograph on record. The square is always the dark plate ground, so its
     words use the stage's own fixed inks: the theme's inks turn dark on it. */
  return (
    <div
      className={`${
        aspect === 'cover' ? 'absolute inset-0 px-3' : aspect === 'band' ? 'aspect-[3/1] w-full px-6' : 'aspect-square w-full px-6'
      } flex flex-col items-center justify-center gap-2 bg-atlas-night text-center ${className}`}
    >
      {fallbackTitle && (
        <span className={`font-display leading-snug text-atlas-gold ${aspect === 'cover' ? 'text-body' : 'text-card-title'}`}>
          {fallbackTitle}
        </span>
      )}
      <span className="font-reading text-label text-atlas-gold">No photograph yet</span>
    </div>
  );
};

export default ArtworkPlate;
