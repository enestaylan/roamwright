/**
 * The ridges of a glacier or of sea ice under pressure: broken plates that overlap in short runs, each with the small ones it has thrown off beside it,
 * many small and a few as large as a house, and smaller ones along the ice's own edge. Drawn with the material of ice (`createIceMaterial`).
 *
 * ```js
 * import { GB } from 'roamwright/geometry/builder/builder.js';
 * import { layPressureRidges } from 'roamwright/geometry/land/pressure-ridges.js';
 *
 * const ice = new GB();
 * const plates = [...layPressureRidges(ice, { ground: () => 0, ridges: { count: 6 } })].flat(); // a ridge at a time: a frame may be drawn between
 * ```
 *
 * @level part
 * @need the broken, piled-up ice of a glacier's back or a frozen sea
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { buildIceBlock, buildIceFoot } from './ice-shards.js';

const RIDGES = { count: 25, across: 342, from: -32, deep: 161, slant: 0.29, reach: [23, 74], high: [4, 7], grows: 0.041 };

/**
 * @typedef {object} IcePlate One plate that stands, for what stops a visitor.
 * @property {number} x Metres from the origin.
 * @property {number} z
 * @property {number} r How far it reaches.
 */

/**
 * Builds them, a ridge at a time.
 *
 * @param {import('../builder/builder.js').GB} builder
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground The height of the ground, from the origin's own metres.
 * @param {{ x: number, z: number }} [options.origin]
 * @param {() => number} [options.random]
 * @param {() => number} [options.sizes] What the plates' sizes are drawn from, apart from the rest, so that a change of them moves none.
 * @param {Partial<typeof RIDGES>} [options.ridges] `count` of them, `across` so many metres, from `from` on over `deep` metres to the north, each lying
 *   askew by up to `slant` and `reach` metres long to either side, `high` metres in its middle and `grows` higher for each metre north.
 * @param {number[]} [options.first] Where the first lies, `[x, z]`; as the others if not said.
 * @param {[number, number]} [options.spread=[0.42, 1.9]] The least and the most a plate's size is times what its ridge has it.
 * @param {{ at: (x: number) => number, reach?: number }} [options.edge] The edge of the ice, along which small plates lie: its z at each x, so far to either side.
 * @param {(x: number, z: number, wide: number) => boolean} [options.keeps] Whether something so wide may lie there: not on a path.
 * @yields {IcePlate[]} The plates of one ridge.
 */
export function* layPressureRidges(
  builder,
  {
    ground,
    origin = { x: 0, z: 0 },
    random = mulberry32(1),
    sizes = mulberry32(2),
    ridges,
    first,
    spread = [0.42, 1.9],
    edge,
    keeps = () => true,
  },
) {
  const { count, across, from, deep, slant, reach: far, high: highs, grows } = { ...RIDGES, ...ridges };
  let laid = [];
  function plate(x, z, wide, high, grit) {
    if (!keeps(x, z, wide)) return;
    const by = lerp(...spread, sizes() ** 2.2), // many small ones, a few as large as a house
      [breadth, tall] = keeps(x, z, wide * by) ? [wide * by, high * by] : [wide, high],
      tone = [0.29 + random() * 0.54, grit * random(), 0];
    buildIceBlock(builder, origin, random, {
      x,
      y: ground(x, z) - tall * 0.47,
      z,
      width: breadth,
      height: tall,
      depth: breadth * (0.35 + random() * 0.45),
      tone,
    });
    if (Math.min(breadth, tall) > 2)
      buildIceFoot(builder, origin, ground, { x, z, size: breadth, tone }, { clearAt: (u, v) => !keeps(u, v, 0) });
    laid.push({ x, z, r: breadth * 0.4 });
  }
  function* give() {
    yield laid;
    laid = [];
  }
  for (let i = 0; i < count; i++) {
    const [cx, cz] = i === 0 && first ? first : [(random() - 0.5) * across, from - random() * deep],
      slope = (random() * 2 - 1) * slant,
      reach = lerp(...far, random()),
      height = lerp(...highs, random()) - cz * grows;
    for (let t = -reach; t < reach; ) {
      const x = cx + t,
        z = cz + t * slope + 5 * Math.sin(t * 0.068) + random() * 5,
        w = 4 + random() * 9,
        h = height * (0.54 + random() * 0.75) * (1 - 0.63 * (t / reach) ** 2);
      plate(x, z, w, h, 0.12);
      if (random() < 0.46) plate(x - w * 0.34, z + w * 0.41, w * 0.65, h * 0.56, 0.24);
      t += w * (0.35 + random() * 0.39) + (random() < 0.14 ? 11 : 0);
    }
    yield* give();
  }
  if (!edge) return;
  for (const side of [-1, 1]) {
    for (let d = 10; d < (edge.reach ?? 204); d += 9 + random() * 16) {
      const x = side * d,
        z = edge.at(x) - random() * 9,
        w = 3 + random() * 3;
      plate(x, z, w, w * (0.83 + random() * 0.64), 0.48);
      for (let j = 0; j < 7; j++) {
        const chip = w * (0.19 + random() * 0.54);
        plate(x + (random() - 0.5) * w * 2, z + (random() - 0.5) * w * 2, chip, chip * 0.93, 0.56);
      }
    }
    yield* give();
  }
}
