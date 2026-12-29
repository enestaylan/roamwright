/**
 * The two banks of the west road. Closest to the slabs are pale poplars with suckers and scrub at their feet. Across from them the willows stand
 * below the flats on a strip of juniper. Both banks have rows of planted pine behind, except where dry grass comes down to the poplars.
 * Distances and the mix along the walks are estimates from the road and the view from above.
 * @module
 */
import { treeRows } from 'roamwright/geometry/maps/map-woods.js';
import { placesAlong } from 'roamwright/math/plane/along-line.js';
import { avenue } from '../roads.js';
import { STOPS } from '../stops.js';

const PINE = ['blackPine', 'blackPine', 'blackPine', 'cedar', 'ash'],
  POPLARS = ['poplar', 'poplar', 'ash', 'poplar', 'maple'],
  verge = { apart: 4.8, loose: 0.38, clear: 1.9, size: [0.85, 1.1] },
  scrub = { apart: 2.15, loose: 0.38, clear: 0.95, size: [0.76, 1.25], kinds: ['juniper'] },
  pines = { apart: 6.4, loose: 2.1, clear: 3.2, size: [0.87, 1.31], kinds: PINE };

// Use the same lines as the cars: the west walk is to the right on the return drive.
// A straight on the map can be over two hundred metres long. Split it before choosing the limits of a stand.
const [east, west] = avenue().map(({ line }) =>
    placesAlong(line, 2)
      .filter(({ z }) => z < -194 && z > -1140)
      .map(({ x, z }) => [x, z]),
  ),
  above = line => line.filter(([, z]) => z < -444),
  willows = east.filter(([, z]) => z < -730),
  below = east.filter(([, z]) => z >= -730),
  westWood = west.filter(([, z]) => z > -800 && z < -466),
  rows = [
    { line: west, ...verge, aside: 6.65, kinds: POPLARS },
    { line: below, ...verge, aside: 8.1, kinds: ['maple', 'ash', 'maple'], apart: 6 },
    { line: willows, ...verge, aside: 8.65, kinds: ['willow', 'ash', 'willow', 'maple'], apart: 5.45 },
    { line: west, ...verge, aside: 9.4, kinds: ['maple', 'ash', 'poplar'], apart: 5.6, loose: 1.06, size: [0.46, 0.86] },
    { line: above(west), ...pines, aside: 14 },
    { line: westWood, ...pines, aside: 20.4 },
    { line: westWood, ...pines, aside: 27.2 },
    { line: westWood, ...pines, aside: 33.6 },
    { line: above(east), ...pines, aside: 14 },
    { line: above(east), ...pines, aside: 20.4, kept: 0.78 },
    { line: above(east), ...pines, aside: 27.2 },
    { line: above(east), ...pines, aside: 33.6 },
    { line: west, ...scrub, aside: 7.8, kept: 0.8 },
    { line: willows, ...scrub, aside: 7.2 },
  ];

/**
 * @param {number[]} trees The trees of the woods and car parks that already stand here.
 * @param {Function} open Where a tree can stand.
 * @returns {object[]} Trees fitted between the woods and the walks.
 */
export function hillTrees(trees, open) {
  return treeRows(rows, {
    trees,
    seed: 109,
    isOpen: (x, z, kind) => {
      if (!open(x, z) || STOPS.some(stop => Math.hypot(stop.x - x, stop.z - z) < 5)) return false;
      const space = kind === 'juniper' ? 1.08 : kind === 'poplar' ? 0.58 : 0.91;
      return open(x + space, z) && open(x - space, z) && open(x, z + space) && open(x, z - space);
    },
  });
}
