/**
 * Country that goes on for ever: where woods stand and how lush the ground lies at any place, worked out from the place alone, with no
 * grid laid out first. For the ground past a land's edge, which is seen for kilometres and never baked, and for a land whose every
 * thread asks after its woods. The ground's shader draws the same country pixel by pixel from the same numbers
 * (`rendering/land/wild-country-surface.js`), so the trees planted by this stand in the woods it paints. Woods gather in the hollows of the
 * land's own swells and leave the crowns bare; a land with finished heights to read has `open-country.js`, which knows its slopes and streams
 * too.
 *
 * ```js
 * import { createWildCountry } from 'roamwright/geometry/land/wild-country.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 *
 * const wild = createWildCountry({ noise: createNoise(7), look: { woods: 0.2 } }); // a fifth of it wooded
 * const { wood, lush } = wild.at(5200, -8100, {}); // anywhere, however far, with nothing laid out first
 * ```
 * @level place
 * @need country that runs on past my land, to the horizon
 * @module
 */

import { clamp, sstep } from '../../math/numbers/scalar.js';

/** The numbers of a wild country. A world changes any of them in its own look. */
export const WILD_COUNTRY = Object.freeze({
  /** The share of the ground that is wooded, 0 to 1. */
  woods: 0.16,
  /** The swells of the land its woods keep to the hollows of: metres across one, their octaves and seed (the land's own height noise),
   *  and how much a hollow counts. */
  swells: Object.freeze({ across: 260, octaves: 3, seed: 1, counts: 3 }),
  /** Chance, in patches: metres across a patch and how much it counts. */
  patches: Object.freeze([Object.freeze([560, 2.4]), Object.freeze([180, 2.1])]),
  /** The lobes and the tatters of a wood's edge, the same way. */
  edge: Object.freeze([Object.freeze([70, 1]), Object.freeze([22, 0.55]), Object.freeze([8, 0.3])]),
  /** How far, in the same measure, a wood takes to stand close. */
  thins: 0.32,
  /** How much a hollow counts for how lush the ground lies; metres to a patch of soil, and how much that counts. */
  lush: Object.freeze({ hollow: 2.6, soil: 340, counts: 2.1 }),
  /** The first seed of its noises. */
  seed: 1290,
});

const TRIED = 3000, // places tried for how much a place must suit a wood, so that its share of the ground is wooded
  STRIDE = [317.3, 491.9]; // metres from one of them to the next, along either axis: far apart, and off every noise's lattice

/**
 * Makes a country.
 * @param {object} options
 * @param {{ vnoise: (x: number, z: number, seed: number) => number, fbm: (x: number, z: number, octaves: number, seed: number) => number }} options.noise -
 *   The world's noise (`createNoise`).
 * @param {Partial<typeof WILD_COUNTRY>} [options.look] - Changes to {@link WILD_COUNTRY}.
 * @returns {{ at: (x: number, z: number, out: { wood: number, lush: number }, bare?: number) => { wood: number, lush: number }, least: number, look: typeof WILD_COUNTRY }}
 *   `at` fills `out`: `wood`, 0 to 1, thinning at its ragged edge, and `lush`, -1 (parched) to 1; `bare` makes a place that much
 *   less a wood's (a steppe's edge). `least` and `look` are what the shader is made with.
 */
export function createWildCountry({ noise: { vnoise, fbm }, look: changes }) {
  const look = { ...WILD_COUNTRY, ...changes },
    { swells, patches, edge, lush, seed, thins } = look,
    chances = [...patches, ...edge];
  // How low (x, z) lies among the swells of the land, and how well it suits a wood.
  const hollowAt = (x, z) => 0.5 - fbm(x / swells.across, z / swells.across, swells.octaves, swells.seed);
  function suits(x, z, hollow) {
    let sum = hollow * swells.counts;
    for (let i = 0; i < chances.length; i++) sum += (vnoise(x / chances[i][0], z / chances[i][0], seed + i) - 0.5) * chances[i][1];
    return sum;
  }
  const tried = new Float32Array(TRIED);
  for (let i = 0; i < TRIED; i++) {
    const x = (i % 60) * STRIDE[0],
      z = Math.floor(i / 60) * STRIDE[1];
    tried[i] = suits(x, z, hollowAt(x, z));
  }
  const least = tried.sort()[Math.min(TRIED - 1, Math.floor(TRIED * (1 - look.woods)))] - thins / 2;
  function at(x, z, out, bare = 0) {
    const hollow = hollowAt(x, z),
      soil = fbm(x / lush.soil, z / lush.soil, 2, seed + 8) - 0.5;
    out.wood = sstep(0, thins, suits(x, z, hollow) - least - bare);
    out.lush = clamp(hollow * lush.hollow + soil * lush.counts, -1, 1);
    return out;
  }
  return { at, least, look };
}
