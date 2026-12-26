/**
 * What stands round a quarter of a town of today: where the quarter ends, and the houses beyond it and over its river. Worker-safe.
 *
 * ```js
 * const quarter = planQuarter({ seed: 7 }),
 *   bounds = quarterBounds(quarter.plan);
 * const beyond = skylineHouses({ seed: 7, bounds }); // for `createCityQuarterView`
 * ```
 *
 * @level place
 * @need the rest of a town of today, seen round its quarter and over its river
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { wallFrame } from '../builder/city-surface.js';

const WALL_OFF = 0.1; // metres from the end of the quay's pavement to the river wall
const BEHIND = 34; // metres of the quarter's own houses behind its last street

/**
 * Where a quarter ends, metres.
 *
 * @typedef {object} QuarterBounds
 * @property {number} x0 The least x of its streets.
 * @property {number} x1 The greatest.
 * @property {number} edge The z of the edge of its quay: the river lies beyond.
 * @property {number} back The z behind its last street.
 */

/**
 * Finds where a quarter with a quay ends.
 *
 * @param {ReturnType<typeof import('./street-plan.js').planStreets>} plan Its streets (`planQuarter(...).plan`).
 * @returns {QuarterBounds} Its bounds. A plan without a quay throws.
 */
export function quarterBounds({ legs, nodes }) {
  const quay = legs.find(leg => leg.kind === 'quay');
  if (!quay) throw new RangeError('a quarter by a river needs a street of the kind quay');
  let x0 = Infinity,
    x1 = -Infinity,
    back = Infinity;
  for (const { x, z } of nodes) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    back = Math.min(back, z);
  }
  // the river lies towards greater z, on the left of the quay's line or on its right
  const walk = quay.walks[quay.sections[0].left[1] > 0 ? 0 : 1];
  return { x0, x1, edge: quay.half + walk + WALL_OFF, back: back - BEHIND };
}

/**
 * Plans the rest of a town: rows of houses on the far bank and round the quarter, for the plainest level of detail.
 *
 * @param {object} o
 * @param {number} o.seed The same seed gives the same skyline.
 * @param {QuarterBounds} o.bounds Where the quarter ends ({@link quarterBounds}).
 * @param {number} [o.wide=190] How broad the river is, metres.
 * @returns {object[]} Descriptions for `buildHouse`.
 */
export function skylineHouses({ seed, bounds: { x0, x1, edge, back }, wide: broad = 190 }) {
  const random = mulberry32(seed + 5),
    houses = [];
  const row = (from, to, { tall = 1, gap = 0 }) => {
    const { frame, length } = wallFrame(from, to, 0),
      at = (u, out) => [frame.x + frame.ax * u + frame.nx * out, frame.z + frame.az * u + frame.nz * out];
    for (let u = 0; u < length; ) {
      const tower = random() < 0.12 * tall,
        wide = tower ? 22 + random() * 14 : 11 + random() * 16,
        deep = tower ? 24 : 15,
        height = tower ? 45 + random() * 85 * tall : 13 + random() * 22;
      if (random() > gap)
        houses.push({
          footprint: [at(u, 0), at(u + wide, 0), at(u + wide, -deep), at(u, -deep)],
          sides: ['street', 'court', 'court', 'court'],
          height,
          use: tower ? 'office' : random() < 0.6 ? 'home' : 'shop',
          age: tower ? 10 + random() * 60 : 15 + random() * 130,
          seed: Math.floor(random() * 2 ** 31),
          y: 0,
        });
      u += wide + (random() < 0.15 ? 12 : 0.3);
    }
  };
  const bank = edge + broad;
  for (let i = 0; i < 4; i++)
    row([620 + i * 40, bank + 16 + i * 62], [-620 - i * 40, bank + 16 + i * 62], { tall: 0.5 + i * 0.35, gap: i * 0.08 });
  for (let i = 0; i < 4; i++) {
    row([x0 - 60 - i * 60, edge - 18], [x0 - 60 - i * 60, back - 60], { tall: 1, gap: 0.1 });
    row([x1 + 60 + i * 60, back - 60], [x1 + 60 + i * 60, edge - 18], { tall: 1, gap: 0.1 });
    row([x0 - 60, back - 62 - i * 64], [x1 + 60, back - 62 - i * 64], { tall: 1.3, gap: 0.1 });
  }
  return houses;
}
