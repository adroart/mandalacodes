/**
 * The globe's look.
 *
 * One place that says how the earth is drawn: how far the land lifts off the
 * ocean, how bright the engraved coast is, whether a graticule or a stipple is
 * laid on, how strongly one side falls into shadow, and how wide the limb
 * glows. `?look=` picks a look by name so candidates can be compared on the
 * real page; with no parameter the page draws DEFAULT_LOOK.
 */

export type Rgb = [number, number, number];

export interface GlobeLook {
  name: string;
  /** Shader colours as sRGB triplets, 0 to 1: core, mid and edge of the sea. */
  ocean: [core: Rgb, mid: Rgb, edge: Rgb];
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
  halo?: Rgb;
  /** Multiplier on the crisp rim line at the sphere's edge. */
  rimGain: number;
}

const CLASSIC: GlobeLook = {
  name: 'classic',
  ocean: [[0.157, 0.129, 0.102], [0.11, 0.09, 0.071], [0.063, 0.051, 0.035]],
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
    ocean: [[0.169, 0.137, 0.102], [0.102, 0.082, 0.063], [0.043, 0.035, 0.027]],
    landGain: 2.4,
    coastGain: 1.7,
    graticule: 0.05,
    shade: 0.72,
    haloGain: 2.3,
    halo: [0.478, 0.384, 0.22],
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
    halo: [0.42, 0.341, 0.2],
    rimGain: 1.8,
  },
  /* Deep night: a cool blue-black sea under warm gold land and lights. */
  night: {
    ...CLASSIC,
    name: 'night',
    ocean: [[0.102, 0.133, 0.188], [0.067, 0.094, 0.133], [0.027, 0.039, 0.063]],
    landGain: 2.1,
    coastGain: 1.6,
    graticule: 0.06,
    shade: 0.6,
    haloGain: 2.4,
    halo: [0.239, 0.345, 0.471],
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
