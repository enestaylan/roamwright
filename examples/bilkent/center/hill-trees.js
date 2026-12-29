/**
 * The pines of the avenue: beyond the gate, and on the two banks of the west road. Closest to the slabs are pale poplars with suckers and scrub at their feet. Across from them the willows stand
 * below the flats on a strip of juniper. Both banks have rows of planted pine behind, except where dry grass comes down to the poplars.
 * Distances and the mix along the walks are estimates from the road and the view from above.
 * @module
 */
import { treeRows } from 'roamwright/geometry/maps/map-woods.js';
import { placesAlong } from 'roamwright/math/plane/along-line.js';
import { GATE_ROWS, HILL_ROWS } from '../data/planting.js';
import { ROUND_ROADS } from '../outskirts.js';
import { carriageways } from '../roads.js';
import { STOPS } from '../stops.js';

const LONGEST = 2; // metres between two points of a way: a straight on the map can be over two hundred long
// The west walk is to the right on the way back.
const finely = line => placesAlong(line, LONGEST).map(({ x, z }) => [x, z]),
  [east, west] = carriageways().map(finely),
  byGate = GATE_ROWS.map(([leg, from, to, row]) => ({
    line: finely(ROUND_ROADS.find(road => road.leg === leg).line).filter(([x]) => x > from && x < to),
    ...row,
  })),
  rows = HILL_ROWS.map(([side, north, south, row]) => ({
    line: { east, west }[side].filter(([, z]) => z > north && z < south),
    ...row,
  })).concat(byGate);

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
      const space = kind === 'creepingJuniper' ? 1.08 : kind === 'whitePoplar' ? 0.58 : 0.91;
      return open(x + space, z) && open(x - space, z) && open(x, z + space) && open(x, z - space);
    },
  });
}
