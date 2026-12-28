/**
 * Knots of plants set out together, as they grow: a copse of trees in open grass with scrub round its eaves, and the groves about a lake
 * or a spring in a dry land. They say only what stands where; what draws it is the caller's (`rendering/plants/plant-cover.js`).
 *
 * ```js
 * import { plantCopse, waterGroves } from 'roamwright/geometry/plants/plant-clumps.js';
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 *
 * const random = mulberry32(5),
 *   plants = waterGroves({ x: 0, z: 0, rx: 60, rz: 40 }, { random });
 * plantCopse((kind, x, z, size) => plants.push([kind, x, z, size]), { x: 300, z: 0, random });
 * ```
 * @level place
 * @need a copse in a meadow, or the palms and scrub that ring a desert's water
 * @module
 */
import { TAU, lerp } from '../../math/numbers/scalar.js';

/**
 * A copse: how many trees it has at the least and most; metres across its trees at the most (`reach`); the kinds of its trees and of the
 * low growth round them, a `shrubs` share of which is shrub and the rest grass; and their sizes, from the least to so much more.
 */
export const COPSE = Object.freeze({
  trees: [5, 13],
  reach: 26,
  tree: 'broadleaf',
  shrub: 'bush',
  grass: 'grass',
  shrubs: 0.6,
  treeSize: [0.7, 0.55],
  lowSize: [0.7, 0.7],
});

/**
 * Plants a copse: a knot of trees, and as many shrubs and tussocks about its eaves.
 *
 * @param {(kind: string, x: number, z: number, size: number) => void} put Takes each plant.
 * @param {object} told
 * @param {number} told.x Its middle, metres.
 * @param {number} told.z
 * @param {() => number} told.random A repeatable stream.
 * @param {Partial<typeof COPSE>} [told.shape] Changes to {@link COPSE}.
 */
export function plantCopse(put, { x, z, random, shape = {} }) {
  const { trees, reach: most, tree, shrub, grass, shrubs, treeSize, lowSize } = { ...COPSE, ...shape },
    count = trees[0] + Math.floor(random() * (trees[1] - trees[0] + 1)),
    reach = most * (0.55 + random() * 0.45);
  for (let k = 0; k < count; k++) {
    const angle = random() * TAU,
      out = reach * 0.5 * Math.sqrt(random());
    put(tree, x + Math.cos(angle) * out, z + Math.sin(angle) * out, treeSize[0] + random() * treeSize[1]);
  }
  for (let k = 0; k < count; k++) {
    const angle = random() * TAU,
      out = reach * (0.45 + random() * 0.25);
    put(random() < shrubs ? shrub : grass, x + Math.cos(angle) * out, z + Math.sin(angle) * out, lowSize[0] + random() * lowSize[1]);
  }
}

/**
 * The groves about a water: the band they stand in, in the water's own radii (`from`, `to`); metres between clumps along it and the most
 * clumps; and what a clump is made of, row by row: the kind, how many at the least and how many more, metres across the scatter of them, and
 * their sizes, from the least to so much more.
 */
export const WATER_GROVES = Object.freeze({
  from: 1.08,
  to: 1.9,
  spacing: 13,
  most: 80,
  clump: Object.freeze([
    { kind: 'palm', count: [1, 3], spread: 9, size: [0.75, 0.6] },
    { kind: 'bush', count: [0, 3], spread: 14, size: [0.9, 0.8] },
    { kind: 'grass', count: [2, 4], spread: 16, size: [0.8, 0.7] },
  ]),
});

/**
 * Sets out the groves round one water: clumps on the dry ground about it, closest at its edge.
 *
 * @param {{ x: number, z: number, rx: number, rz: number }} water Its middle and its two radii, metres.
 * @param {object} told
 * @param {() => number} told.random A repeatable stream.
 * @param {(x: number, z: number) => number} [told.shore] How far out a place lies, 1 at the water's edge, where that edge is ragged
 *   (`lakeReach` of `land/ragged-outline.js`): where a bay of it reaches out past the band's start, the clump stands back beyond it.
 * @param {Partial<typeof WATER_GROVES>} [told.shape] Changes to {@link WATER_GROVES}.
 * @returns {[kind: string, x: number, z: number, size: number][]} The plants.
 */
export function waterGroves({ x: cx, z: cz, rx, rz }, { random, shore = () => Infinity, shape = {} }) {
  const { from, to, spacing, most, clump } = { ...WATER_GROVES, ...shape },
    plants = [],
    count = Math.min(most, Math.round((Math.PI * (rx + rz) * from) / spacing));
  for (let n = 0; n < count; n++) {
    const angle = ((n + random() * 0.7) / count) * TAU,
      drawn = lerp(from, to, random() ** 1.6),
      reach = shore(cx + Math.cos(angle) * rx * drawn, cz + Math.sin(angle) * rz * drawn),
      out = reach < from ? (drawn * from) / reach : drawn,
      x = cx + Math.cos(angle) * rx * out,
      z = cz + Math.sin(angle) * rz * out;
    // asked anew at each plant, so that a clump is oftener small than large
    for (const { kind, count: many, spread, size } of clump)
      for (let k = 0; k < many[0] + random() * many[1]; k++) {
        const wide = size[0] + random() * size[1];
        plants.push([kind, x + (random() - 0.5) * spread, z + (random() - 0.5) * spread, wide]);
      }
  }
  return plants;
}
