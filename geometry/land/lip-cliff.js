/**
 * A cliff under a line of its own, with the high ground behind it: a weathered face from the lip down to the ground at its foot, and the plateau running
 * back from the lip, over rows further and further apart, down to a shore of its own. It is for a scene seen from the cliff's top or from below it, whose
 * lie is formulas; a land's own cliffs are `createLandCliffs`.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { raiseLipCliff } from 'roamwright/geometry/land/lip-cliff.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 *
 * const rock = new GeometryBuilder(), turf = new GeometryBuilder(); // its face, and the ground behind its lip
 * raiseLipCliff({ rock, turf }, { // two builders of vertex colours
 *   reach: 1100,
 *   lipAt: x => 5 + 12 * Math.sin(x / 90),
 *   topAt: () => 58,
 *   groundAt: () => 3,
 *   noise: createNoise(7),
 * });
 * ```
 *
 * @level part
 * @need a cliff with a town or a shore below it, seen from its lip
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { lerp } from '../../math/numbers/scalar.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

/** Its cells and its look: columns along it, rows down its face, the rows behind the lip (metres back from it), linear colours. */
export const LIP_CLIFF = Object.freeze({
  columns: 220,
  rows: 10,
  back: [0, -7, -22, -70, -200, -500, -750, -1000, -1300, -1600],
  /** How far its foot stands out from its lip, least and more, and how deep the weather has worn it. */
  foot: [13, 9],
  worn: 8,
  rock: [0.21, 0.195, 0.175],
  bare: [0.13, 0.125, 0.1],
  turf: [0.07, 0.09, 0.042],
});

/**
 * Raises it, the land's south (+z) before it.
 *
 * @param {{ rock: object, turf: object }} into The builders of its face and of the ground behind.
 * @param {object} told
 * @param {number} told.reach Metres it runs either way.
 * @param {(x: number) => number} told.lipAt How far south its lip is at x.
 * @param {(x: number) => number} told.topAt The lip's height.
 * @param {(x: number, z: number) => number} told.groundAt The height of the ground before it.
 * @param {{ fbm: Function, ridged: Function }} told.noise
 * @param {(x: number, y: number, z: number) => number} [told.settle] A last word on a point's height: down under the sea at the land's ends.
 * @param {{ x: number, z: number }} [told.origin] Where its middle lies in the world.
 * @param {object} [told.look] Other measures than LIP_CLIFF.
 */
export function raiseLipCliff(
  { rock, turf },
  { reach, lipAt, topAt, groundAt, noise, settle = (x, y) => y, origin = { x: 0, z: 0 }, look = {} },
) {
  const { fbm, ridged } = noise,
    { columns, rows, back, foot: out, worn, rock: stone, bare, turf: green } = { ...LIP_CLIFF, ...look },
    along = share => (2 * share - 1) * reach,
    set = (x, y, z) => [origin.x + x, y, origin.z + z],
    face = (share, down) => {
      const x = along(share),
        lip = lipAt(x),
        foot = lip + out[0] + out[1] * fbm(x * 0.01, 3.3, 2, 5),
        y = lerp(topAt(x), groundAt(x, foot) - 1.5, down),
        gully = (ridged(x * 0.045, y * 0.06, 3, 17) - 0.45) * worn * Math.sqrt(Math.sin(Math.PI * Math.min(down + 0.04, 1)));
      return set(x, settle(x, y, lip), lip + down ** 0.8 * (foot - lip) + gully);
    },
    last = back.length - 1,
    plateau = (share, behind) => {
      const x = along(share),
        row = Math.round(behind * last),
        z = lipAt(x) + back[row],
        rolling = row ? (fbm(x * 0.012, row * 3.1, 2, 23) - 0.5) * 3 * row + row * row * 0.5 : 0;
      return set(x, settle(x, topAt(x) + rolling, z), z);
    };
  sampleSurface(rock, columns, rows, face, (share, down) =>
    dim(stone, 0.7 + 0.5 * fbm(along(share) * 0.02, face(share, down)[1] * 0.22, 2, 9)),
  );
  const tone = (share, behind) => {
    const row = Math.floor(behind * last);
    return dim(row ? green : bare, 0.85 + 0.3 * fbm(along(share) * 0.003, row * 1.7, 2, 3)); // bare at the lip, turf behind
  };
  sampleSurface(turf, columns, last, plateau, tone, { flip: true });
}
