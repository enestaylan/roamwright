/**
 * A building's walkable plan laid out as boxes: rooms and corridors with flat floors, and ramps where a stair climbs from one
 * floor to the next. Each box knows its floor under a point and the ceiling over it, so a space's `ground` and `ceiling` can be
 * read from the plan. Boxes on different storeys must not overlap in plan: a space's colliders stand on the plan alone.
 * Worker-safe.
 *
 * ```js
 * const plan = createCellPlan([
 *   { x0: 0, x1: 6, z0: 0, z1: 5, y: 0, top: 3 },
 *   { x0: 6, x1: 9, z0: 1, z1: 3, y: 0, head: 2.4, ramp: { along: 'x', from: 6, to: 9, rise: 1.5 } },
 * ]);
 * const height = plan.ground(7, 2); // on the ramp
 * ```
 *
 * @level place
 * @need rooms, corridors and stairs one can walk through, told as boxes
 * @module
 */

/**
 * @typedef {object} RoomCell
 * @property {number} x0 - West edge, metres in the room's frame; `x1` east, `z0` north, `z1` south.
 * @property {number} x1
 * @property {number} z0
 * @property {number} z1
 * @property {number} y - The floor's height, or a ramp's height at its foot.
 * @property {number} [top] - The ceiling's height over the cell.
 * @property {number} [head] - Or the headroom over its floor, following a ramp's slope.
 * @property {{ along: 'x'|'z', from: number, to: number, rise: number }} [ramp] - A slope climbing `rise` metres from the
 * coordinate `from` to `to` along its axis (either way).
 */

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * How far (x, z) lies outside a cell, metres (0 within it).
 *
 * @param {RoomCell} cell
 * @param {number} x
 * @param {number} z
 * @returns {number} Metres.
 */
export function cellDistance(cell, x, z) {
  const dx = Math.max(cell.x0 - x, 0, x - cell.x1),
    dz = Math.max(cell.z0 - z, 0, z - cell.z1);
  return Math.hypot(dx, dz);
}

/**
 * The floor of a cell under (x, z): flat, or a ramp's slope, held at its ends beyond them.
 *
 * @param {RoomCell} cell
 * @param {number} x
 * @param {number} z
 * @returns {number} The height, metres.
 */
export function cellFloor(cell, x, z) {
  const ramp = cell.ramp;
  if (!ramp) return cell.y;
  const a = ramp.along === 'z' ? z : x;
  return cell.y + ramp.rise * clamp01((a - ramp.from) / (ramp.to - ramp.from));
}

/**
 * The ceiling over a cell at (x, z): its `top`, or its headroom over the floor there.
 *
 * @param {RoomCell} cell
 * @param {number} x
 * @param {number} z
 * @returns {number} The height, metres.
 */
export function cellCeiling(cell, x, z) {
  return cell.top ?? cellFloor(cell, x, z) + cell.head;
}

/**
 * The cell holding (x, z), or the nearest within `margin` metres (a doorway's depth, a body pressed to a wall), or null.
 * The first of the cells that hold the point wins, so a landing listed before the flights it joins takes their shared edge.
 * @param {RoomCell[]} cells
 * @param {number} x
 * @param {number} z
 * @param {number} [margin=0]
 * @returns {RoomCell | null}
 */
export function cellAt(cells, x, z, margin = 0) {
  let best = null,
    far = margin;
  for (let i = 0; i < cells.length; i++) {
    const d = cellDistance(cells[i], x, z);
    if (d === 0) return cells[i];
    if (d <= far) {
      far = d;
      best = cells[i];
    }
  }
  return best;
}

/**
 * A plan's floor and ceiling readers for a space: `ground(x, z)` and `ceiling(x, z)` in the room's frame, each the nearest
 * cell's within `margin`, else `outside` plus `low` headroom. Use `headroom` for a walking space’s relative ceiling.
 * @param {RoomCell[]} cells
 * @param {{ margin?: number, outside?: number, low?: number }} [o]
 * @returns {{ at: (x: number, z: number) => RoomCell | null, ground: (x: number, z: number) => number, ceiling: (x: number, z: number) => number, headroom: (x: number, z: number) => number }}
 */
export function createCellPlan(cells, { margin = 1, outside = 0, low = 2.4 } = {}) {
  const at = (x, z) => cellAt(cells, x, z, margin);
  return {
    at,
    ground(x, z) {
      const cell = at(x, z);
      return cell ? cellFloor(cell, x, z) : outside;
    },
    headroom(x, z) {
      const cell = at(x, z);
      return cell ? cellCeiling(cell, x, z) - cellFloor(cell, x, z) : low;
    },
    ceiling(x, z) {
      const cell = at(x, z);
      return cell ? cellCeiling(cell, x, z) : outside + low;
    },
  };
}
