/**
 * Place repeatable patches of scenery around a moving observer.
 * @module
 */

// Unchanged slots that may lie inside one upload run: two changed slots fewer than this apart are uploaded together,
// sparing a WebGL call per isolated slot
const MAX_UPLOAD_GAP = 32;

/**
 * Sample one candidate per world cell around the observer. Each level keeps a square ring of cell indices,
 * so crossing a cell boundary visits only the rows and columns entering range, not the whole square. Accepted
 * candidates occupy a dense prefix: a departure swaps the last accepted candidate into its place, and a new
 * candidate appends. Ring bounds are available to `finish` for fading or clipping overlap between levels.
 * @param {object} options - Sampling levels and callbacks.
 * @param {{cell: number, half: number, refill: number}[]} options.rings - Levels from fine to coarse.
 *   Cell width and refill distance are in world units. At full density each side spans `2 * half` cells.
 * @param {(col: number, row: number, seed: number) => number} options.hash - Repeatable offset in [0, 1).
 * @param {[number, number]} options.seeds - Separate hash seeds for the X and Z offsets.
 * @param {(level: number, index: number, x: number, z: number, h1: number, h2: number, col: number, row: number, cell: number) => boolean} options.fill -
 *   Write the candidate at the supplied dense slot and return true when it is occupied. A rejected slot is beyond the drawn count.
 * @param {(level: number, from: number, to: number) => void} options.move - Copy the last accepted candidate's output
 *   into a departing candidate's slot, keeping the drawn prefix dense without scanning the grid.
 * @param {(level: number) => void} [options.start] - Called before a complete refill so its old output can be cleared.
 * @param {(grids: {cell: number, count: number, inner: number, outer: number, ranges: Int32Array, rangeCount: number}[]) => void} [options.finish] -
 *   Called once after any levels change. `ranges` holds ascending `[start, count]` slot runs at even and odd indices,
 *   one run wherever changed slots stand fewer than 32 unchanged slots apart; `rangeCount` is the number of runs. Counts and bounds describe
 *   the current levels and are reused on later updates.
 * @returns {((x: number, z: number, density?: number) => boolean) & {
 *   invalidate: (x0?: number, z0?: number, x1?: number, z1?: number) => void
 * }} Update using world X/Z. Density scales each level’s half-width from zero to full size. Returns true when at least
 *   one level changes. Calling `invalidate()` marks every ring stale so the next update refills it; passing world bounds
 *   `(x0, z0, x1, z1)` marks only rings whose current square overlaps that box.
 * @example
 * ```js
 * import { createHash } from 'roamwright/math/random.js';
 * import { createScatterGrid } from 'roamwright/geometry/scatter-grid.js';
 *
 * const trees = [];
 * const update = createScatterGrid({
 *   rings: [{ cell: 8, half: 2, refill: 4 }],
 *   hash: createHash(42), seeds: [1, 2],
 *   move(level, from, to) { trees[to] = trees[from]; },
 *   fill(level, index, x, z) {
 *     trees[index] = [x, z];
 *     return true;
 *   },
 * });
 * update(0, 0); // 16 tree positions
 * update(1, 0); // false, still inside the refill distance
 * ```
 */
export function createScatterGrid({ rings, hash, seeds, fill, move, start, finish }) {
  const grids = rings.map(ring => {
    const capacity = (2 * ring.half) ** 2;
    return {
      ...ring,
      x: Infinity,
      z: Infinity,
      halfUsed: -1,
      count: 0,
      inner: 0,
      outer: 0,
      centreColumn: 0,
      centreRow: 0,
      side: 0,
      where: new Int32Array(capacity),
      cells: new Int32Array(capacity),
      dirty: new Uint8Array(capacity),
      ranges: new Int32Array(capacity * 2),
      rangeCount: 0,
    };
  });
  const slotOf = (grid, col, row) => {
    const side = grid.side;
    return (((row % side) + side) % side) * side + (((col % side) + side) % side);
  };
  const touch = (grid, slot) => (grid.dirty[slot] = 1);
  const remove = (level, grid, col, row) => {
    const cell = slotOf(grid, col, row),
      index = grid.where[cell];
    if (index < 0) return;
    const last = grid.count - 1;
    if (index !== last) {
      const other = grid.cells[last];
      move(level, last, index);
      grid.where[other] = index;
      grid.cells[index] = other;
      touch(grid, index);
    }
    grid.where[cell] = -1;
    grid.cells[last] = -1;
    grid.count--;
  };
  const add = (level, grid, col, row) => {
    const cell = slotOf(grid, col, row),
      index = grid.count,
      offsetX = hash(col, row, seeds[0]),
      offsetZ = hash(col, row, seeds[1]);
    if (fill(level, index, (col + offsetX) * grid.cell, (row + offsetZ) * grid.cell, offsetX, offsetZ, col, row, grid.cell)) {
      grid.where[cell] = index;
      grid.cells[index] = cell;
      grid.count++;
      touch(grid, index);
    } else grid.where[cell] = -1;
  };
  const collectRanges = grid => {
    let count = 0,
      start = -1,
      end = -1;
    for (let slot = 0; slot < grid.where.length; slot++) {
      if (!grid.dirty[slot]) continue;
      if (start < 0) {
        start = slot;
        end = slot + 1;
      } else if (slot - end >= MAX_UPLOAD_GAP) {
        grid.ranges[count * 2] = start;
        grid.ranges[count * 2 + 1] = end - start;
        count++;
        start = slot;
        end = slot + 1;
      } else end = slot + 1;
      grid.dirty[slot] = 0;
    }
    if (start >= 0) {
      grid.ranges[count * 2] = start;
      grid.ranges[count * 2 + 1] = end - start;
      count++;
    }
    grid.rangeCount = count;
  };
  const refill = (level, grid, centreColumn, centreRow, half) => {
    grid.side = half * 2;
    grid.count = 0;
    grid.where.fill(-1);
    grid.cells.fill(-1);
    start?.(level);
    for (let row = centreRow - half; row < centreRow + half; row++)
      for (let col = centreColumn - half; col < centreColumn + half; col++) add(level, grid, col, row);
  };
  const update = (x, z, density = 1) => {
    let changed = false;
    let inner = 0;
    for (let level = 0; level < grids.length; level++) {
      const grid = grids[level];
      const half = Math.round(grid.half * Math.max(0, Math.min(1, density)));
      grid.rangeCount = 0;
      grid.inner = inner;
      grid.outer = Math.max(inner, half * grid.cell - grid.refill);
      inner = grid.outer;
      if (grid.halfUsed === half && Math.abs(x - grid.x) + Math.abs(z - grid.z) < grid.refill) continue;
      const centreColumn = Math.floor(x / grid.cell),
        centreRow = Math.floor(z / grid.cell);
      grid.x = x;
      grid.z = z;
      if (grid.halfUsed === half && grid.centreColumn === centreColumn && grid.centreRow === centreRow) continue;
      const oldHalf = grid.halfUsed;
      if (oldHalf !== half || Math.abs(centreColumn - grid.centreColumn) >= half * 2 || Math.abs(centreRow - grid.centreRow) >= half * 2) {
        grid.centreColumn = centreColumn;
        grid.centreRow = centreRow;
        grid.halfUsed = half;
        refill(level, grid, centreColumn, centreRow, half);
        collectRanges(grid);
        changed = true;
        continue;
      }
      const left = grid.centreColumn - half,
        right = grid.centreColumn + half,
        top = grid.centreRow - half,
        bottom = grid.centreRow + half,
        newLeft = centreColumn - half,
        newRight = centreColumn + half,
        newTop = centreRow - half,
        newBottom = centreRow + half,
        overlapLeft = Math.max(left, newLeft),
        overlapRight = Math.min(right, newRight);
      // Remove whole departing column strips first: an incoming cell may reuse their wrapped slot.
      for (let col = left; col < newLeft; col++) for (let row = top; row < bottom; row++) remove(level, grid, col, row);
      for (let col = newRight; col < right; col++) for (let row = top; row < bottom; row++) remove(level, grid, col, row);
      for (let row = top; row < newTop; row++) for (let col = overlapLeft; col < overlapRight; col++) remove(level, grid, col, row);
      for (let row = newBottom; row < bottom; row++) for (let col = overlapLeft; col < overlapRight; col++) remove(level, grid, col, row);
      // Fill only the entering strips; cells in the old and new squares' overlap retain their place in the ring.
      for (let col = newLeft; col < left; col++) for (let row = newTop; row < newBottom; row++) add(level, grid, col, row);
      for (let col = right; col < newRight; col++) for (let row = newTop; row < newBottom; row++) add(level, grid, col, row);
      for (let row = newTop; row < top; row++) for (let col = overlapLeft; col < overlapRight; col++) add(level, grid, col, row);
      for (let row = bottom; row < newBottom; row++) for (let col = overlapLeft; col < overlapRight; col++) add(level, grid, col, row);
      grid.centreColumn = centreColumn;
      grid.centreRow = centreRow;
      collectRanges(grid);
      changed = true;
    }
    if (changed) finish?.(grids);
    return changed;
  };
  update.invalidate = (x0, z0, x1, z1) => {
    const bounded = x0 !== undefined;
    for (let level = 0; level < grids.length; level++) {
      const grid = grids[level];
      if (!bounded) {
        grid.halfUsed = -1;
        continue;
      }
      if (grid.halfUsed <= 0) continue;
      const minX = (grid.centreColumn - grid.halfUsed) * grid.cell,
        maxX = (grid.centreColumn + grid.halfUsed) * grid.cell,
        minZ = (grid.centreRow - grid.halfUsed) * grid.cell,
        maxZ = (grid.centreRow + grid.halfUsed) * grid.cell;
      if (maxX >= x0 && minX <= x1 && maxZ >= z0 && minZ <= z1) grid.halfUsed = -1;
    }
  };
  return update;
}
