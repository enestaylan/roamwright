/**
 * The walls of a building laid out as a cell plan (room-cells.js): each cell walled round from its lowest floor to its highest
 * ceiling, open wherever another cell touches it, holed by the doors set between cells that stand a partition apart, and with
 * a lintel over every open joint where one cell's ceiling stands higher than its neighbour's.
 *
 * ```js
 * const kit = createRoomKit(),
 *   house = kit.startRoom('house', { x: 0, z: 0 });
 * const cells = [
 *   { id: 'hall', x0: -4, x1: 0, z0: -2, z1: 2, y: 0, top: 2.8 },
 *   { id: 'store', x0: 0.4, x1: 3, z0: -2, z1: 2, y: 0, top: 2.4 },
 * ];
 * cellShell(house, kit, cells, [{ x: 0.2, z: 0, w: 1, h: 2 }]);
 * ```
 *
 * @level place
 * @need several rooms in one building, laid out as a plan with doors between them
 * @module
 */
import { C } from '../builder/primitives.js';
import { cellCeiling, cellFloor, createCellPlan } from './room-cells.js';
import { bar, put } from './room-frame.js';

const TOUCH = 0.02; // how near two edges lie to count as one line
const OPEN = 1e3; // an opening's height: through the wall's whole height

// A cell's four edges as `wallRun` takes them, each along its inner face with the cell on its right: north west to east, east
// north to south, south east to west, west south to north. `line` is the edge's fixed coordinate, `axis` the one it runs along.
function edgesOf(c) {
  return [
    { side: 'n', a: [c.x0, c.z0], b: [c.x1, c.z0], axis: 'x', line: c.z0, s0: c.x0, s1: c.x1, flip: false },
    { side: 'e', a: [c.x1, c.z0], b: [c.x1, c.z1], axis: 'z', line: c.x1, s0: c.z0, s1: c.z1, flip: false },
    { side: 's', a: [c.x1, c.z1], b: [c.x0, c.z1], axis: 'x', line: c.z1, s0: c.x0, s1: c.x1, flip: true },
    { side: 'w', a: [c.x0, c.z1], b: [c.x0, c.z0], axis: 'z', line: c.x0, s0: c.z0, s1: c.z1, flip: true },
  ];
}
const OPPOSITE = { n: 's', s: 'n', e: 'w', w: 'e' };
// Where a coordinate along an edge lies from its start, metres.
const along = (edge, v) => (edge.flip ? edge.s1 - v : v - edge.s0);
// The point on an edge's line at `v` along its axis, `[x, z]`.
const pointOn = (edge, v) => (edge.axis === 'x' ? [v, edge.line] : [edge.line, v]);
// Height range of a cell: its lowest floor and highest ceiling over its corners.
function heights(cell) {
  let lowest = Infinity,
    highest = -Infinity;
  for (const [x, z] of [
    [cell.x0, cell.z0],
    [cell.x1, cell.z0],
    [cell.x0, cell.z1],
    [cell.x1, cell.z1],
  ]) {
    lowest = Math.min(lowest, cellFloor(cell, x, z));
    highest = Math.max(highest, cellCeiling(cell, x, z));
  }
  return { lo: lowest, hi: highest };
}

/**
 * The spans where another cell touches an edge: `[from, to, other]` along the edge's axis.
 * @param {object[]} cells
 * @param {object} cell
 * @param {object} edge
 */
function joints(cells, cell, edge) {
  const out = [];
  for (const other of cells) {
    if (other === cell) continue;
    const facing = edgesOf(other).find(e => e.side === OPPOSITE[edge.side]);
    if (Math.abs(facing.line - edge.line) > TOUCH) continue;
    const from = Math.max(edge.s0, facing.s0),
      to = Math.min(edge.s1, facing.s1);
    if (to - from > 0.05) out.push([from, to, other]);
  }
  return out;
}

/**
 * Walls round every cell of a plan.
 * @param {object} room - The room.
 * @param {object[]} cells - The plan's cells (room-cells.js); each may carry `wall` (options for its `wallRun`s, such as `tone`,
 * `thick`, `gb`) and `id`.
 * @param {Array<{ x: number, z: number, w: number, h: number, sill?: number, fill?: Function, into?: string, stop?: boolean }>} doors - The
 * doorways between cells a partition apart, and out of the plan: the middle of each on the line of the walls it pierces, its
 * width and height, and what fills it in the wall of the cell named `into` (a door leaf opening into that cell). Set `stop` at an exit to stop the walker on the threshold.
 * @param {Function} wallRun - The room kit's `wallRun`.
 * @param {object} [options] - Default `wallRun` options for every cell; `floor` `{ gb, col }` for the slab under each doorway's
 * depth between two partitions; `reach` how far from a wall's line a door may stand to pierce it (0.5 m).
 */
export function cellWalls(room, cells, doors, wallRun, options = {}) {
  const reach = options.reach ?? 0.5,
    { floor, reach: _r, ...base } = options;
  for (const cell of cells) {
    const { lo: lowest, hi: highest } = heights(cell),
      opts = { stacked: true, ...base, ...cell.wall, base: lowest };
    for (const edge of edgesOf(cell)) {
      const holes = [];
      for (const [from, to, other] of joints(cells, cell, edge)) {
        holes.push({ at: along(edge, (from + to) / 2), w: to - from, h: OPEN, sill: 0 });
        // a lintel where the neighbour's ceiling stands lower than this cell's, faced into this cell
        const mid = pointOn(edge, (from + to) / 2),
          own = cellCeiling(cell, mid[0], mid[1]),
          theirs = cellCeiling(other, mid[0], mid[1]);
        if (own - theirs > 0.05) {
          const a = pointOn(edge, edge.flip ? to : from),
            b = pointOn(edge, edge.flip ? from : to);
          wallRun(room, a, b, own - theirs, [], { ...opts, base: theirs, solid: false, skirt: false, dado: 0, thick: 0.2 });
        }
      }
      for (const d of doors) {
        const [across, run] = edge.axis === 'x' ? [d.z, d.x] : [d.x, d.z];
        if (Math.abs(across - edge.line) > reach || run < edge.s0 || run > edge.s1) continue;
        if (d.stop) bar(room, d.x, d.z, edge.axis === 'x' ? d.w / 2 : 0.05, edge.axis === 'z' ? d.w / 2 : 0.05);
        holes.push({
          at: along(edge, run),
          w: d.w,
          h: d.h,
          sill: (d.sill ?? cellFloor(cell, d.x, d.z)) - lowest,
          fill: d.into === cell.id ? d.fill : undefined,
        });
      }
      // A continuous dado rail belongs on a solid wall. It would cross a doorway or a stair landing at waist height.
      const cutRail = opts.rail && holes.some(q => q.sill < opts.dado + 0.03 && q.sill + q.h > opts.dado - 0.03);
      wallRun(room, edge.a, edge.b, highest - lowest, holes, cutRail ? { ...opts, rail: false } : opts);
    }
  }
  if (!floor) return;
  // the doorway's floor across the depth between two partitions
  for (const door of doors) {
    const near = cells.filter(c => c.x0 - reach <= door.x && door.x <= c.x1 + reach && c.z0 - reach <= door.z && door.z <= c.z1 + reach);
    if (near.length < 2) continue;
    const y = Math.min(...near.map(c => cellFloor(c, door.x, door.z))),
      onX = near.some(c => Math.abs(c.z0 - door.z) <= reach || Math.abs(c.z1 - door.z) <= reach);
    const a = onX ? 'z' : 'x',
      start = Math.min(...near.map(c => c[a + '1'])),
      end = Math.max(...near.map(c => c[a + '0'])),
      mid = (start + end) / 2;
    if (end > start)
      put(
        floor.gb,
        room,
        onX ? door.x : mid,
        y - 0.1,
        onX ? mid : door.z,
        onX ? door.w : end - start,
        0.1,
        onX ? end - start : door.w,
        floor.col,
      );
  }
}

/**
 * Lay a building from a plan of rooms with level ceilings and stairs spanning whole cells. Furniture and lighting follow
 * in the same room frame. Returns the bounds and the floor and relative ceiling readers used by `finishRoom`.
 * @param {object} room - A started room.
 * @param {object} kit - The room kit's surface and stair builders.
 * @param {object[]} cells - As for `cellWalls`, with absolute `top`, optional `ramp.steps`, and optional per-cell `floor` options.
 * @param {object[]} doors - As for `cellWalls`.
 * @param {object} [options]
 * @param {object} [options.wall] - Options for `wallRun`.
 * @param {object} [options.floor] - `tone` for boards (and `boards`' own options, as `bed`), or `tiles` (a pattern function) and `size` for stone paving.
 * @param {object} [options.beams] - Options for a beamed ceiling instead of plain plaster.
 */
export function cellShell(room, kit, cells, doors, { wall, floor = {}, beams } = {}) {
  const stone = room.B.stone;
  cellWalls(room, cells, doors, kit.wallRun, {
    thick: 0.3,
    ...wall,
    floor: { gb: floor.tiles ? stone : room.B.wood, col: C(floor.tone ?? 0x756550) },
  });
  for (const cell of cells) {
    const { x0, x1, z0, z1, y, top, ramp } = cell,
      surface = cell.floor ?? floor;
    if (ramp) {
      const alongZ = ramp.along === 'z';
      kit.stairFlight(room, {
        along: ramp.along,
        foot: ramp.from,
        top: ramp.to,
        rise: ramp.rise,
        steps: ramp.steps ?? Math.ceil(ramp.rise / 0.18),
        from: alongZ ? x0 : z0,
        to: alongZ ? x1 : z1,
        base: y,
        builder: surface.tiles ? stone : room.B.wood,
        tone: surface.tone,
      });
    } else if (surface.tiles) kit.tiles(room, stone, x0, x1, z0, z1, y, surface.size ?? 0.65, surface.tiles);
    else kit.boards(room, x0, x1, z0, z1, y, surface.tone, surface);
    if (beams) kit.beamedCeiling(room, x0, x1, z0, z1, top, beams);
    else kit.plainCeiling(room, x0, x1, z0, z1, top);
  }
  const plan = createCellPlan(cells),
    left = Math.min(...cells.map(c => c.x0)),
    right = Math.max(...cells.map(c => c.x1)),
    north = Math.min(...cells.map(c => c.z0)),
    south = Math.max(...cells.map(c => c.z1));
  return {
    ground: plan.ground,
    ceiling: plan.headroom,
    cx: (left + right) / 2,
    cz: (north + south) / 2,
    bx: (right - left) / 2,
    bz: (south - north) / 2,
  };
}
