/**
 * A comber: one great wave that stands up over its trough, the lip curled over and broken into veins of foam. Its height, its place and its lean are
 * the mesh's own, so that it runs in, rises and falls as one draw: a sea's wall before a coast, a lake lifted out of its bed. Worker-safe.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { comber, COMBER_RIBS } from 'roamwright/geometry/land/comber.js';
 *
 * const water = new GeometryBuilder();
 * comber(water, { ribs: COMBER_RIBS, long: 224, taper: 43, seed: 6 }); // one metre high: the mesh's scale says how high it stands
 * console.log(water.count / 3); // corners
 * ```
 *
 * @level part
 * @need a great wave that rises out of a sea or a lake: a flood, a tidal bore, a spirit of the water
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { sstep } from '../../math/numbers/scalar.js';
import { C } from '../builder/primitives.js';

const TROUGH = 0.08, // metres the ends lie under the level it rises from
  SINK = 19, // metres its ends lag behind its middle
  RIPPLE = 0.52, // metres its folds run to and fro
  WHITE = 0xc7d8d5, // foam on the crest, and the thinner threads down its face
  THREADS = 0x557b88;

/**
 * Its section across the way it runs, from the long back through the lip to the trough before it: `[ahead, up, color]`, `up` a share of its height.
 *
 * @type {Array<[number, number, number]>}
 */
export const COMBER_RIBS = [
  [-58, -0.08, 0x12293a],
  [-37, 0.12, 0x152d3c],
  [-23, 0.47, 0x17313e],
  [-10, 0.88, 0x1f404d],
  [0, 1, 0x284e5a],
  [3, 1.02, 0x386372],
  [5, 1.03, 0x749799],
  [6.5, 1, 0x73999f],
  [7.3, 0.95, 0x426977],
  [8, 0.88, 0x2b5163],
  [8.5, 0.79, 0x203e50],
  [9, 0.69, 0x193447],
  [9.5, 0.59, 0x122938],
  [10, 0.46, 0x112636],
  [11, 0.36, 0x112737],
  [13, 0.23, 0x132c3d],
  [15, 0.14, 0x1b3c4e],
  [18, 0.07, 0x295260],
  [23, -0.09, 0x385964],
];

/**
 * Lays one along z, running to +x, its middle at the builder's origin and one metre high.
 *
 * @param {import('../builder/builder.js').GB} builder The builder it goes into.
 * @param {object} [options]
 * @param {Array<[number, number, number]>} [options.ribs] Its section, as {@link COMBER_RIBS}.
 * @param {number} [options.long=224] Metres from end to end.
 * @param {number} [options.taper=43] Metres over which each end sinks away.
 * @param {number} [options.step=1] Metres from one row of corners to the next.
 * @param {[number, number]} [options.lip] The first and the last rib of its lip, where the foam lies and its face turns over.
 * @param {number} [options.foam=0.58] How much must gather at a place to show: less for a whiter wave, 1 for none.
 * @param {[number, number]} [options.foamColors] sRGB hex: on the crest, and down the face.
 * @param {number} [options.vary=0.12] How much one corner's colour differs from the next.
 * @param {number} [options.seed=1]
 */
export function comber(
  builder,
  {
    ribs = COMBER_RIBS,
    long = 224,
    taper = 43,
    step = 1,
    lip = [4, 11],
    foam = 0.58,
    foamColors = [WHITE, THREADS],
    vary = 0.12,
    seed = 1,
  } = {},
) {
  const chance = mulberry32(seed),
    rows = Math.round(long / step),
    half = long / 2,
    [first, last] = lip,
    crest = (first + last + 1) / 2, // the ribs up to here are the crest's, the rest the face's
    indices = [],
    base = builder.count / 3;
  for (let j = 0; j <= rows; j++) {
    const z = j * step - half,
      edge = 1 - sstep(half - taper, half, Math.abs(z)),
      bend = 2.1 * Math.sin(z * 0.16) + 0.7 * Math.cos(z * 0.57) - SINK * (1 - edge),
      swell = 0.98 + 0.036 * Math.sin(z * 0.28) + 0.016 * Math.cos(z * 1.16);
    for (let i = 0; i < ribs.length; i++) {
      const [x, y, color] = ribs[i],
        tilt = sstep(first, last, i) * (1 - sstep(last + 3, last + 8, i)) * 1.12 - 0.15,
        // the folds run obliquely over it, and the foam follows them instead of striping the whole face
        ripple = Math.sin(z * 0.74 + i * 0.61) * Math.cos(z * 0.31 - i * 0.28),
        gathers = 0.38 * ripple + chance() * 0.33 + (i === first + 2 || i === first + 3 ? 0.37 : 0),
        white = gathers > foam && i >= first && i <= last;
      builder.raw(
        x + bend + ripple * RIPPLE + chance() * 0.22,
        (y * (swell + ripple * 0.017 + chance() * 0.025) + TROUGH) * edge - TROUGH,
        z + 0.24 * Math.sin(i + z),
        tilt,
        Math.sqrt(1 - Math.min(1, tilt * tilt)),
        0,
        ...C(white ? foamColors[i <= crest ? 0 : 1] : color, vary, chance),
      );
      if (!i || !j) continue;
      const corner = j * ribs.length + i,
        behind = corner - ribs.length;
      indices.push(behind - 1, corner - 1, behind, behind, corner - 1, corner);
    }
  }
  builder.triangles(base, indices);
}
