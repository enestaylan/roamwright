/**
 * A town's walls and houses for the eye and for whoever flies, as upright blocks: thousands of them make one solid that is asked in no time, because only the
 * few about a point are looked at. The blocks are what `standingGround` tells of a building that says how `high` it is; walkers are stopped by the
 * space's own colliders and feel nothing of these.
 *
 * ```js
 * import { createSpaces } from 'roamwright';
 * import { blockField } from 'roamwright/motion/solids/block-field.js';
 *
 * const spaces = createSpaces({ id: 'town' });
 * spaces.solids.add(blockField([{ x: 4, y: 0, z: -9, halfWide: 3, halfDeep: 4, turn: 0.3, high: 7 }]));
 * ```
 *
 * @level world
 * @need a whole town that hides what is behind it and that no flyer goes through
 * @module
 */

const CELL = 12, // metres a side of a square of the plan
  UNDER = 2; // metres a block goes down into the ground where it does not say

/**
 * @typedef {object} Block
 * @property {number} x Its middle, metres; `z` likewise.
 * @property {number} y The height from which `high` counts up and `down` counts down.
 * @property {number} z
 * @property {number} halfWide Metres; of a `round` one, its radius.
 * @property {number} [halfDeep]
 * @property {number} [turn=0] Radians about the upright, from +z towards +x.
 * @property {boolean} [round=false]
 * @property {number} high Metres.
 * @property {number} [down=2] Metres.
 */

// How far a point is from a block, less than 0 within it.
function fromBlock({ x: midX, z: midZ, halfWide, halfDeep, sin, cos, round, y0, y1 }, x, y, z) {
  const [dx, dz] = [x - midX, z - midZ],
    over = Math.max(y0 - y, y - y1);
  let aside, ahead;
  if (round) [aside, ahead] = [Math.hypot(dx, dz) - halfWide, -Infinity];
  else [aside, ahead] = [Math.abs(dx * cos - dz * sin) - halfWide, Math.abs(dx * sin + dz * cos) - halfDeep];
  return Math.hypot(Math.max(aside, 0), Math.max(ahead, 0), Math.max(over, 0)) + Math.min(0, Math.max(aside, ahead, over));
}

/**
 * @param {Block[]} blocks Those that do not say how `high` they are are left out.
 * @returns {{ distance: (x: number, y: number, z: number) => number, bounds: { x: number, y: number, z: number, r: number }, grain: number, flightOnly: true }} A solid for `createKeepOut`
 *   (`spaces.solids`). Its distance is never more than the true one, and right within twelve metres.
 */
export function blockField(blocks) {
  const cells = new Map(),
    low = [Infinity, Infinity, Infinity],
    most = [-Infinity, -Infinity, -Infinity];
  for (const { x, y, z, halfWide, halfDeep = halfWide, turn = 0, round = false, high, down = UNDER } of blocks) {
    if (!(high > 0)) continue;
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)],
      reach = round
        ? [halfWide, halfWide]
        : [Math.abs(cos) * halfWide + Math.abs(sin) * halfDeep, Math.abs(sin) * halfWide + Math.abs(cos) * halfDeep],
      block = { x, z, halfWide, halfDeep, sin, cos, round, y0: y - down, y1: y + high },
      from = [x - reach[0], block.y0, z - reach[1]],
      to = [x + reach[0], block.y1, z + reach[1]];
    for (const axis of [0, 1, 2]) {
      low[axis] = Math.min(low[axis], from[axis]);
      most[axis] = Math.max(most[axis], to[axis]);
    }
    for (let i = Math.floor(from[0] / CELL); i <= Math.floor(to[0] / CELL); i++)
      for (let k = Math.floor(from[2] / CELL); k <= Math.floor(to[2] / CELL); k++) {
        const name = `${i},${k}`;
        if (!cells.has(name)) cells.set(name, []);
        cells.get(name).push(block);
      }
  }
  if (!cells.size) throw new RangeError('A field of blocks needs one that says how high it is');
  // what may be near in each square: its own and those of the eight round it
  const about = new Map();
  function near(i, k) {
    const name = `${i},${k}`;
    let found = about.get(name);
    if (!found) {
      found = new Set();
      for (let across = i - 1; across <= i + 1; across++)
        for (let along = k - 1; along <= k + 1; along++) for (const block of cells.get(`${across},${along}`) ?? []) found.add(block);
      about.set(name, (found = [...found]));
    }
    return found;
  }
  const [x, y, z] = low.map((from, axis) => (from + most[axis]) / 2);
  return {
    distance(atX, atY, atZ) {
      let least = CELL;
      for (const block of near(Math.floor(atX / CELL), Math.floor(atZ / CELL))) least = Math.min(least, fromBlock(block, atX, atY, atZ));
      return least;
    },
    bounds: { x, y, z, r: Math.hypot(...low.map((from, axis) => (most[axis] - from) / 2)) },
    grain: 0.05,
    flightOnly: true,
  };
}
