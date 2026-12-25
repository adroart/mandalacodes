/* The words of "The artwork" section under every reading. Shared by the live
   section (ArtworkPath.tsx) and the prerendered card page
   (scripts/cardPageBody.ts), so the two can never say different things. */
export const ARTWORK_PATH_COPY = {
  eyebrow: 'The artwork',
  heading: 'This card is a real piece of art',
  lede: 'Each of the sixty-four cards is a physical artwork by Adrian Rasmussen. If this one stays with you, it can live with you.',
  see: { title: 'See the artwork', detail: 'Photographs, sizes and prices' },
  atlas: { title: 'Find its light on the Atlas', detail: 'Every piece has its place on the globe' },
  wall: {
    title: 'Place your intention',
    detail: 'A piece that is yours is anchored on the grid and holds what you ask of it. Anyone can leave an intention on its wall',
  },
} as const;

const sentence = (text: string) => text ? text.charAt(0).toUpperCase() + text.slice(1).toLowerCase() : text;

export function artworkFacts(piece: { material?: string; dimensions?: string }): string {
  return [piece.material && sentence(piece.material), piece.dimensions].filter(Boolean).join(' · ');
}
