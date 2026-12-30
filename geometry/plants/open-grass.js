/**
 * The grass of an open country, cell by cell round the eye: from what its ground is like at a place it says which tuft stands there, how high, how dry
 * and in what colour, and what else has its place among them: tide wrack on a shore, a wood's ferns, flowers, dead leaves where nothing grows. What
 * a tuft patch asks (`rendering/plants/plant-tuft-patch.js`). Four to begin from: `OPEN_GRASS.meadow`; `OPEN_GRASS.steppe`, whose grass stands
 * in thin bunches, cured to straw, and `OPEN_GRASS.bunches`, the same on ground as `createNaturalCover` tells it, green where it is damp; and
 * `OPEN_GRASS.lawn`, mown short. Worker-safe, and nothing is allocated for a tuft.
 *
 * ```js
 * import { createOpenGrass } from 'roamwright/geometry/plants/open-grass.js';
 *
 * const noise = (x, z, seed) => 0.5 + 0.5 * Math.sin(x * 12.9 + z * 78.2 + seed);
 * const tuftAt = createOpenGrass({
 *   noise,
 *   ground: () => 2,
 *   depth: () => -5, // metres of water: dry land
 *   coverAt: (x, z, out) => Object.assign(out, [0.1, 0.4, 0, 0]),
 *   colorAt: (x, z, out) => Object.assign(out, [90, 110, 60]),
 * });
 * const tuft = {};
 * if (tuftAt(3, 4, 0.7, 0.6, 8, 11, tuft, 0.36)) console.log(tuft.plant, tuft.tall);
 * ```
 *
 * @level place
 * @need grass over the open country of a world that has no fields there
 * @module
 */
import { TUFT_SHAPE } from './plant-tuft.js';
import { standAt } from './plant-set-out.js';
import { createSward, layLitter, tintTuft } from './sward.js';

/**
 * What a country's grass is like. `growth` is `createSward`'s; `soil` reads its damp, drought and stones from the cover at a place (`[dry, damp, stony,
 * built over]`, shares); `hardpan` is the least share of stone on which none grows, and how much more a hardy tuft bears (null, it grows on any);
 * `cured` is how dry a tuft is at least, and how much less where the ground is damp (null, as the sward says); `fair` is the shares of damp and of
 * drought past which other flowers grow, and `parched` how dry a place is for them.
 */
export const OPEN_GRASS = Object.freeze({
  meadow: Object.freeze({
    growth: Object.freeze({}),
    soil(cover, out) {
      out.damp = cover[1];
      out.dry = cover[0] * 0.6;
      out.stones = cover[2] * 0.8;
    },
    hardpan: null,
    cured: null,
    fair: Object.freeze([0.5, 0.3]),
    parched: cover => cover[0],
  }),
  steppe: Object.freeze({
    growth: Object.freeze({
      ...{ short: 0.1, tall: 0.42, cover: 0.62, tussock: 1.5, plant: 'bunch' },
      green: Object.freeze([1.12, 1.1, 0.92]),
      straw: Object.freeze([1.66, 1.45, 1.02]),
    }),
    soil(cover, out) {
      out.damp = 0;
      out.dry = 0.7 - cover[1] * 0.4;
      out.stones = Math.min(1, cover[0] * 1.3 + cover[2]);
    },
    hardpan: Object.freeze([0.16, 0.3]),
    cured: Object.freeze([0.92, 0.34]),
    fair: Object.freeze([0.62, 0.3]),
    parched: cover => cover[2] + cover[0],
  }),
  bunches: Object.freeze({
    growth: Object.freeze({
      ...{ short: 0.14, tall: 0.46, rank: 0.1, cover: 0.86, tussock: 1.3, plant: 'bunch' },
      green: Object.freeze([0.96, 1.04, 0.72]),
      straw: Object.freeze([1.3, 1.16, 0.84]),
    }),
    soil(cover, out) {
      out.damp = cover[1] * 0.8;
      out.dry = cover[0] * 0.75;
      out.stones = cover[2] * 0.6;
    },
    hardpan: Object.freeze([0.5, 0.5]),
    cured: Object.freeze([0.8, 1]),
    fair: Object.freeze([0.5, 0.45]),
    parched: cover => cover[0],
  }),
  lawn: Object.freeze({
    growth: Object.freeze({ short: 0.07, tall: 0.105, rank: 0.02, cover: 1, tussock: 0.7 }),
    soil(cover, out) {
      out.damp = cover[1] * 0.4;
      out.dry = cover[0] * 0.5;
      out.stones = cover[2];
    },
    hardpan: null,
    cured: null,
    fair: Object.freeze([2, 2]), // mown before anything flowers
    parched: () => 0,
  }),
});

// Grass that nobody cuts: how many times as tall and as wide as the lawn's it stands, metres to which the lowest of it comes, and how much of it has gone to straw by summer.
const UNMOWN = { tall: 4.4, wide: 0.5, least: 0.3, sere: 0.3 };

// How dry the ground may be for what is left to grow on it to flower: past this it has withered.
const WITHERED = 0.9;

const SHORE = -0.7, // metres of water: nearer the water's level than this the ground is too wet for grass
  TIDE = [-2, 0.6], // and between these a shore may have weed
  NONE = () => null;

/**
 * Makes what a patch asks of each of its cells.
 *
 * @param {object} country
 * @param {typeof OPEN_GRASS.meadow} [country.look] What its grass is like.
 * @param {(x: number, z: number, seed: number) => number} country.noise Seeded value noise, 0 to 1.
 * @param {(x: number, z: number) => number} country.ground The ground's height, metres.
 * @param {(x: number, z: number) => number} country.depth Metres of water there; less than 0 on dry land.
 * @param {(x: number, z: number, out: number[]) => ArrayLike<number>} country.coverAt What the ground is like: `[dry, damp, stony, built over]`.
 * @param {(x: number, z: number, out: number[]) => ArrayLike<number>} country.colorAt Its sRGB colour, whole numbers from 0 to 255.
 * @param {(x: number, z: number, cover: ArrayLike<number>) => boolean} [country.bare] Where none grows: a road, a town, a field of corn.
 * @param {(x: number, z: number) => number} [country.clearOf] How much of it stands at a place, 0 to 1: less about what has trodden it down.
 * @param {(ix: number, iz: number, cell: number, spot: object) => boolean} [country.setOut] Which cells have a place for something set out
 *   (`createSetOut`).
 * @param {(spot: object) => string | null} [country.weedAt] What the sea has left there (`createWrack`).
 * @param {(spot: object, cover: ArrayLike<number>) => string | null} [country.floorAt] What grows there in a wood's shade.
 * @param {(ground: 'damp' | 'dry' | 'fair' | 'left', x: number, z: number, ix: number, iz: number) => string | null} [country.flowerAt] What flowers among it, `left` where nobody mows and it is not parched.
 * @param {(x: number, z: number) => number} [country.unmownAt] How far a mown sward is left to grow there, 0 to 1: tall, going to seed, some of it straw.
 * @param {number} [country.ceiling=Infinity] Metres up, over which no grass grows.
 * @returns {(x: number, z: number, chance: number, mix: number, ix: number, iz: number, tuft: object, cell: number) => boolean} Writes the tuft of a cell
 *   at (x, z) into `tuft`, or gives back false where there is none: `chance` and `mix` its two draws in 0 to 1, (ix, iz) the cell, `cell` its size.
 */
export function createOpenGrass({
  look = OPEN_GRASS.meadow,
  noise,
  ground: groundAt,
  depth: depthAt,
  coverAt,
  colorAt,
  bare = () => false,
  clearOf = () => 1,
  setOut = () => false,
  weedAt = NONE,
  floorAt = NONE,
  flowerAt = NONE,
  unmownAt = () => 0,
  ceiling = Infinity,
}) {
  const { hardpan, cured, fair, parched } = look,
    swardAt = createSward({ vnoise: noise, growth: look.growth }),
    cover = [0, 0, 0, 0],
    color = [0, 0, 0],
    soil = { damp: 0, dry: 0, stones: 0 },
    growth = { high: 0, r: 1, g: 1, b: 1, dry: 0, stalks: 0 },
    spot = { x: 0, z: 0, own: 0, turn: 0 };
  return function tuftAt(x, z, chance, mix, ix, iz, tuft, cell) {
    const depth = depthAt(x, z),
      placed = setOut(ix, iz, cell, spot),
      weed = placed && depth > TIDE[0] && depth < TIDE[1] && weedAt(spot);
    if (weed) return standAt(tuft, weed, spot, groundAt, 0);
    if (depth > SHORE) return false;
    coverAt(x, z, cover);
    if (bare(x, z, cover)) return false;
    const floor = placed && floorAt(spot, cover);
    if (floor) return standAt(tuft, floor, spot, groundAt);
    if (chance * mix < 0.02 || (hardpan && cover[2] > hardpan[0] + hardpan[1] * mix)) return false;
    look.soil(cover, soil);
    if (!swardAt(x, z, mix, soil, growth) || clearOf(x, z) <= 1 - chance) return false;
    const high = groundAt(x, z);
    if (high > ceiling) return false;
    const left = growth.plant === 'litter' ? 0 : unmownAt(x, z);
    if (left > 0.05) {
      growth.high = Math.max(growth.high * (1 + left * (UNMOWN.tall - 1)), UNMOWN.least * left * (0.6 + 0.8 * chance));
      growth.dry = Math.min(1, growth.dry + left * UNMOWN.sere * mix);
      growth.stalks = Math.max(growth.stalks, left * chance);
      const pale = left * UNMOWN.sere * (0.4 + 1.2 * mix);
      growth.r *= 1 + 0.55 * pale;
      growth.g *= 1 + 0.2 * pale;
      if (left > 0.4) growth.plant = 'grass';
    }
    tuft.dry = cured ? Math.max(growth.dry, cured[0] - cover[1] * cured[1]) : growth.dry;
    tuft.stalks = growth.stalks;
    tuft.y = high - 0.03;
    tuft.wide = 0.5 + chance * 0.38 + cover[1] * 0.16 + left * UNMOWN.wide;
    tuft.tall = growth.high / TUFT_SHAPE.tallest;
    colorAt(x, z, color);
    if (growth.plant === 'litter') {
      tintTuft(tuft, color, 0, 1.1);
      return layLitter(tuft, chance);
    }
    tuft.among = flowerAt(
      left > 0.6 && cover[0] < WITHERED ? 'left' : cover[1] > fair[0] ? 'damp' : parched(cover) > fair[1] ? 'dry' : 'fair',
      x,
      z,
      ix,
      iz,
    );
    tuft.plant = growth.plant;
    return tintTuft(tuft, color, 0, 0.96 + chance * 0.3, growth);
  };
}
