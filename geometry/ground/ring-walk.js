/**
 * The walk that runs round a monument's island, a fountain or a bed: a ring of slabs crossed by darker bands at equal steps, with a lawn or anything else within. It gives areas for `layGround`; the
 * later lie over the earlier, so what stands on the island comes after them. Worker-safe.
 *
 * ```js
 * import { ringWalk } from 'roamwright/geometry/ground/ring-walk.js';
 *
 * const areas = ringWalk({ x: 0, z: 0, outer: 12, inner: 10, bands: 14 });
 * ```
 *
 * @level part
 * @need a paved ring round a monument, a fountain or a round lawn, with bands across it
 * @module
 */
import { roundOutline } from './basin.js';

/** The slabs, the bands across them and the lawn within, unless told. */
export const RING_WALK = Object.freeze({
  slabs: { surface: 'flags', colour: 0xcfc8ba, wear: 0.4, seed: 60, group: 'paving' },
  band: { surface: 'granite', colour: 0x93857d, wear: 0.4, group: 'paving' },
  lawn: { surface: 'grass', colour: 0x5f7a37, wear: 0.15, seed: 4 },
});

/**
 * @param {object} ring
 * @param {number} ring.x Its middle, metres. @param {number} ring.z
 * @param {number} ring.outer How far from the middle its outer edge lies, metres. @param {number} ring.inner And its inner one.
 * @param {number} [ring.bands=0] How many bands cross it. @param {number} [ring.wide=1.2] How broad each is at the outer edge, metres.
 * @param {number} [ring.from=0] Where the first lies, radians from east towards south.
 * @param {object} [ring.slabs] @param {object} [ring.band] @param {object} [ring.lawn] Their looks, as rows of `areas` have them, over {@link RING_WALK}; `y` lifts one off the land.
 * @returns {object[]} Rows of `areas`: the slabs, the bands, the lawn.
 */
export function ringWalk({ x, z, outer, inner, bands = 0, wide = 1.2, from = 0, slabs = {}, band = {}, lawn = {} }) {
  const at = (turn, r) => [x + Math.cos(turn) * r, z + Math.sin(turn) * r],
    half = wide / 2 / outer;
  return [
    { ...RING_WALK.slabs, ...slabs, points: roundOutline(x, z, outer) },
    ...Array.from({ length: bands }, (_, i) => {
      const turn = from + (i / bands) * 2 * Math.PI;
      return {
        ...RING_WALK.band,
        ...band,
        points: [
          at(turn - half, inner - 0.05),
          at(turn + half, inner - 0.05),
          at(turn + half, outer - 0.01),
          at(turn - half, outer - 0.01),
        ],
      };
    }),
    { ...RING_WALK.lawn, ...lawn, points: roundOutline(x, z, inner) },
  ];
}
