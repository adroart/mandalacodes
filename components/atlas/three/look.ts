/**
 * The globe's look.
 *
 * One place that says how the earth is drawn: how far the land lifts off the
 * ocean, how bright the engraved coast is, whether a graticule or a stipple is
 * laid on, how strongly one side falls into shadow, and how wide the limb
 * glows. `?look=` picks a look by name so candidates can be compared on the
 * real page; with no parameter the page draws DEFAULT_LOOK.
 */

export interface GlobeLook {
  name: string;
  ocean: [core: string, mid: string, edge: string];
  /** Multiplier on the land's lift above the ocean. */
  landGain: number;
  /** Multiplier on the coast hairline and the waterline. */
  coastGain: number;
  /** 0 to 1: latitude and longitude lines every 15 degrees. */
  graticule: number;
  /** 0 to 1: fine dots filling the land, as on an engraved plate. */
  stipple: number;
  /** 0 to 1: how far the side away from the light falls into shadow. */
  shade: number;
  /** Multiplier on the soft glow at the limb, and its colour. */
  haloGain: number;
  /** Unset keeps the stage's own bronze rim colour. */
  halo?: string;
  /** Multiplier on the crisp rim line at the sphere's edge. */
  rimGain: number;
}

const CLASSIC: GlobeLook = {
  name: 'classic',
  ocean: ['#28211a', '#1c1712', '#100d09'],
  landGain: 1,
  coastGain: 1,
  graticule: 0,
  stipple: 0,
  shade: 0,
  haloGain: 1,
  rimGain: 1,
};

export const GLOBE_LOOKS: Record<string, GlobeLook> = {
  classic: CLASSIC,
  /* A lit body: the land clearly above the sea, one side in shadow so the
     sphere reads round, a warm glow at the limb. */
  lit: {
    ...CLASSIC,
    name: 'lit',
    ocean: ['#2b231a', '#1a1510', '#0b0907'],
    landGain: 2.4,
    coastGain: 1.7,
    graticule: 0.05,
    shade: 0.72,
    haloGain: 2.3,
    halo: '#7a6238',
    rimGain: 1.6,
  },
  /* An engraved plate: stippled land, ruled sea, bright gold coast. */
  engraved: {
    ...CLASSIC,
    name: 'engraved',
    landGain: 1.5,
    coastGain: 2,
    graticule: 0.13,
    stipple: 0.75,
    shade: 0.4,
    haloGain: 1.6,
    halo: '#6b5733',
    rimGain: 1.8,
  },
  /* Deep night: a cool blue-black sea under warm gold land and lights. */
  night: {
    ...CLASSIC,
    name: 'night',
    ocean: ['#1a2230', '#111822', '#070a10'],
    landGain: 2.1,
    coastGain: 1.6,
    graticule: 0.06,
    shade: 0.6,
    haloGain: 2.4,
    halo: '#3d5878',
    rimGain: 1.4,
  },
};

export const DEFAULT_LOOK = 'classic';

export function currentGlobeLook(): GlobeLook {
  if (typeof window !== 'undefined') {
    const asked = new URLSearchParams(window.location.search).get('look');
    if (asked && GLOBE_LOOKS[asked]) return GLOBE_LOOKS[asked];
  }
  return GLOBE_LOOKS[DEFAULT_LOOK];
}
