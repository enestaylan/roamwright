/**
 * How a sward grows: from what the ground is like at a point (damp, dry, stony, trodden), how thick, tall and green the grass
 * stands there. Grass is never even: it grows in tussocks a pace across and in stands some tens of paces across, rank where
 * water lies, short and strawy where the soil is thin, and it gives out in patches where it is dry or walked on.
 * Worker-safe, and nothing is allocated for a sample.
 *
 * ```js
 * const growsAt = createSward({ vnoise: createNoise(3).vnoise }),
 *   grown = {};
 * const isThere = growsAt(4, 9, 0.3, { damp: 0.6, wear: 0.1 }, grown); // and in `grown` how tall and how green
 * ```
 *
 * @level place
 * @need grass that stands thick where it is damp, thin on stones and worn on a path
 * @module
 */

import { SRGB2LIN } from '../../math/numbers/color.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/**
 * The grids a sward is planted on round the viewer, finest first (`rendering/plants/plant-tuft-patch.js`): close by a tuft to each two
 * hands' breadth, then wider tufts of fewer and simpler leaves (`TUFT_DETAIL`). `cell`: metres across a cell; `side`: cells across
 * a tile, which is filled and culled as one; `reach`: metres from the viewer to which the ring stands.
 */
export const SWARD_RINGS = Object.freeze([
  Object.freeze({ cell: 0.36, side: 8, reach: 8.6 }),
  Object.freeze({ cell: 0.75, side: 9, reach: 23 }),
  Object.freeze({ cell: 1.5, side: 12, reach: 64 }),
]);

/** Default growth of {@link createSward}: metres, shares and linear RGB multipliers. */
export const SWARD_GROWTH = Object.freeze({
  /** Metres across a stand of like height, a tussock, and the wandering between green and straw. */
  stand: 19,
  tussock: 1.9,
  sere: 31,
  /** Metres tall: cropped or starved grass, a good stand's, and what standing damp adds. */
  short: 0.17,
  tall: 0.44,
  rank: 0.22,
  /** Share of the ground covered in fair soil, before drought, stones and feet take theirs. */
  cover: 0.94,
  /** The tuft that grows (`geometry/plants/plant-tuft.js`): `grass`, or `bunch` on dry land. */
  plant: 'grass',
  /** Metres under which grass grows as `turf`: its leaves fine and upright, where a tall tuft's would lie spread on the soil. */
  turf: 0.27,
  /** What green growth and straw do to the ground's own colour. */
  green: Object.freeze([0.86, 1.02, 0.64]),
  straw: Object.freeze([1.38, 1.14, 0.72]),
});

/**
 * Has a patch's `place` lay down what `createSward` found on bare ground: its stones and dead leaves, of the ground's own colour.
 * @param {object} tuft - What `place` writes into (`rendering/plants/plant-tuft-patch.js`), its colour the ground's already.
 * @param {number} own - A number of the cell's in [0, 1).
 * @returns {true}
 */
export function layLitter(tuft, own) {
  tuft.plant = 'litter';
  tuft.whole = true;
  tuft.wide = tuft.tall = 0.7 + own * 0.7;
  return true;
}

const LEAST = Object.freeze([0.05, 0.05, 0.02]); // of a live leaf's linear red, green and blue, on however black a ground

/**
 * Gives a tuft the ground's own colour, so that grass and ground are one from afar.
 * @param {object} tuft - What `place` writes into.
 * @param {ArrayLike<number>} bytes - The ground's sRGB colours, 0 to 255, three to a place.
 * @param {number} at - Where the place's three begin.
 * @param {number} by - What to multiply it by.
 * @param {{ r: number, g: number, b: number }} [growth] - What {@link createSward} wrote of the grass there; none for litter.
 * @returns {true}
 */
export function tintTuft(tuft, bytes, at, by, growth) {
  const r = SRGB2LIN[bytes[at]] * by,
    g = SRGB2LIN[bytes[at + 1]] * by,
    b = SRGB2LIN[bytes[at + 2]] * by;
  tuft.r = growth ? Math.max(r, LEAST[0] * by) * growth.r : r;
  tuft.g = growth ? Math.max(g, LEAST[1] * by) * growth.g : g;
  tuft.b = growth ? Math.max(b, LEAST[2] * by) * growth.b : b;
  return true;
}

const LITTERED = 0.45; // the share of dry or stony ground that shows its litter where nothing grows

/**
 * Makes a sward's sampler.
 * @param {object} options
 * @param {(x: number, z: number, seed: number) => number} options.vnoise - Seeded value noise in [0, 1] (`createNoise`).
 * @param {number} [options.seed=811] - First of the four noise seeds it reads.
 * @param {Partial<typeof SWARD_GROWTH>} [options.growth] - Overrides to {@link SWARD_GROWTH}.
 * @returns {(x: number, z: number, pick: number, soil: { damp?: number, dry?: number, stones?: number, wear?: number }, out: object) => boolean}
 *   Whether a tuft of grass or a scatter of litter (`out.plant`) lies at (x, z), `pick` being its own random number in [0, 1);
 *   soil's shares run from 0 to 1. It writes into `out`: `high`, metres; `r`, `g`, `b`, what to multiply the ground's linear
 *   colour by; `dry`, the share of the leaves dead and strawy; `stalks`, the share of the flowering stalks that stand. Of litter
 *   it tells nothing more: it is as large as it is, and of the ground's own colour.
 */
export function createSward({ vnoise, seed = 811, growth = {} }) {
  const grown = { ...SWARD_GROWTH, ...growth },
    { stand, tussock, sere, short, tall, rank, cover, plant, turf, green, straw } = grown;
  return function swardAt(x, z, pick, { damp = 0, dry = 0, stones = 0, wear = 0 }, out) {
    const standing = vnoise(x / stand, z / stand, seed),
      bunch = 0.68 * vnoise(x / tussock, z / tussock, seed + 1) + 0.32 * vnoise(x / (tussock * 0.37), z / (tussock * 0.37), seed + 2),
      lush = clamp(sstep(0.22, 0.78, standing) + damp * 0.6 - dry * 0.55 - stones * 0.4, 0, 1),
      // thin soil shows between the tussocks; good soil closes over
      close = clamp(sstep(0.12, 0.62, bunch + lush * 0.42 - dry * 0.16) + lush * 0.7, 0, 1);
    if (pick > (cover - dry * 0.24 - stones * 0.5) * (0.5 + 0.5 * close) * (1 - wear)) {
      // bare: here and there its stones and dead leaves lie on it
      out.plant = 'litter';
      return pick > 1 - LITTERED * (0.4 + 0.6 * Math.max(dry, stones));
    }
    out.plant = plant;
    // a tussock's middle is its tallest, and where the grass gives out it does so by getting shorter
    const vigour = (0.5 + 0.75 * sstep(0.2, 0.85, bunch)) * lerp(0.45, 1, close);
    out.high = (lerp(short, tall, lush) + rank * damp * damp) * vigour * (1 - 0.55 * wear) * (0.84 + 0.32 * ((pick * 97.13) % 1));
    if (plant === 'grass' && out.high < turf) out.plant = 'turf';
    const sered = clamp(0.34 + (vnoise(x / sere, z / sere, seed + 3) - 0.5) * 1.1 + dry * 0.5 - damp * 0.75 + (0.5 - bunch) * 0.35, 0, 1);
    out.r = lerp(green[0], straw[0], sered);
    out.g = lerp(green[1], straw[1], sered);
    out.b = lerp(green[2], straw[2], sered);
    out.dry = 0.06 + 0.62 * sered * sered;
    // grass flowers where it stands tall and nothing crops or treads it
    out.stalks = clamp(sstep(0.25, 0.8, standing) * 0.9 + (bunch - 0.5) * 0.5 - wear, 0, 1);
    return true;
  };
}
