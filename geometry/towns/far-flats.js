/**
 * Blocks of flats a kilometre off, as a city's edge is seen from outside it: each a dark body with a pale band of balconies round every storey, which is all one sees of it from
 * there. Of nearer ones `planQuarter` (city-quarter.js) has the houses.
 *
 * ```js
 * const faces = new CityFaces();
 * buildFarFlats(faces, { quarters: [{ x: -900, z: 300, over: [200, 300], count: 20, storeys: [8, 14] }], groundAt: () => 0, seed: 29 });
 * ```
 *
 * @level part
 * @need quarters of tall flats on the horizon
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { OPEN_SKY, SIDE, SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const STOREY = 3,
  OUT = 0.7, // metres its balconies stand out: so far off, nothing nearer to the wall would hold
  FOOT = 6; // and its body goes down into the ground

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces What they are added to.
 * @param {object} o
 * @param {{ x: number, z: number, over: number[], count: number, storeys: number[] }[]} o.quarters The middle of each, how far it spreads east and south, how many blocks, and the least and
 *   the most storeys they have.
 * @param {(x: number, z: number) => number} o.groundAt The ground; not a number where there is none, and no block.
 * @param {number} o.seed
 * @param {number[]} [o.walls] Their bodies, 0xrrggbb. @param {number[]} [o.bands] Their balconies.
 * @param {number} [o.turn=0.2] The way the streets run, radians; every other block stands across them.
 */
export function buildFarFlats(
  faces,
  {
    quarters,
    groundAt,
    seed,
    turn: runs = 0.2,
    walls = [0x6f675c, 0x7d7468, 0x5e6266, 0x85776a],
    bands = [0xd9d2c2, 0xcfc6b2, 0xe2ddd2, 0xc7a993, 0xb9c2c4],
  },
) {
  const random = mulberry32(seed),
    [bodies, balconies] = [walls, bands].map(all => all.map(hex => C(hex)));
  for (const { x, z, over, count, storeys } of quarters)
    for (let i = 0; i < count; i++) {
      const [px, pz] = [x + (random() * 2 - 1) * over[0], z + (random() * 2 - 1) * over[1]],
        [wide, deep] = [17 + 13 * random(), 13 + 5 * random()],
        turn = (i % 2 ? runs : runs + Math.PI / 2) + 0.15 * random(),
        many = Math.round(storeys[0] + (storeys[1] - storeys[0]) * random()),
        foot = groundAt(px, pz);
      if (Number.isNaN(foot)) continue;
      const [ax, az] = [(Math.cos(turn) * wide) / 2, (Math.sin(turn) * wide) / 2];
      faces.place(wallFrame([px - ax, pz - az], [px + ax, pz + az], foot).frame, OPEN_SKY);
      faces.use(SURFACE.render, bodies[i % bodies.length], 0.4, i);
      faces.slab([0, wide], [-FOOT, many * STOREY + 1.4], [-deep, 0], SIDE.all);
      faces.use(SURFACE.render, balconies[(i * 3 + many) % balconies.length], 0.3, i);
      for (let k = 1; k <= many; k++) faces.slab([-OUT, wide + OUT], [k * STOREY - 1, k * STOREY + 0.9], [-deep - OUT, OUT], SIDE.all);
    }
}
