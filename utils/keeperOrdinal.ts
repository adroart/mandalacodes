const ORDINAL_WORDS = [
  'first', 'second', 'third', 'fourth', 'fifth',
  'sixth', 'seventh', 'eighth', 'ninth', 'tenth',
];

/** 1 → 'first keeper', 2 → 'second keeper', 11 → 'keeper 11'. */
export function stewardOrdinalLabel(generation: number): string {
  const word = ORDINAL_WORDS[generation - 1];
  return word ? `${word} keeper` : `keeper ${generation}`;
}
