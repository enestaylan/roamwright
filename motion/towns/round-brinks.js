/**
 * Ways through a room whose floor has brinks: raised rows, a stage, a sunken court. A straight way that would go over one goes round it instead, by the steps and aisles there are.
 *
 * ```js
 * const heightAt = (x, z) => (x > 2 && z > 1 ? 1 : x > 2 ? Math.max(0, z + 1) / 2 : 0); // a platform with a ramp up to it
 * const floor = createBrinkWays({ within: [[[0, -4], [0, 4], [6, 4], [6, -4]]], heightAt });
 * floor.isOpen([[1, 3], [5, 3]]); // false: there is a brink between
 * floor.between([1, 3], [5, 3]); // by the ramp
 * ```
 *
 * @level place
 * @need people who come to their seats in a raked hall by its aisles, not over a rail or a brink
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';
import { createWalkGrid } from '../solids/walk-grid.js';

const CELL = 0.25, // metres a side of a cell of the grid
  FELT = 0.1, // metres between two places at which the floor is felt
  LANE = 0.9, // metres of clearance under which a way is counted narrow
  LEVEL = 0.1; // metres between two places of one row

/**
 * @param {object} o
 * @param {number[][][]} o.within The room's floor as convex pieces, metres.
 * @param {(x: number, z: number) => number} o.heightAt The height of what one walks on there, metres.
 * @param {(x: number, z: number) => boolean} [o.isFree] Whether somebody can stand there: no wall, desk or rail.
 * @param {number} [o.most=0.35] The highest step a way takes, metres.
 * @returns {{ isOpen: (line: number[][]) => boolean, between: (from: number[], to: number[]) => number[][] | null, upTo: (line: number[][], place: number[]) => number[][] | null }}
 *   `isOpen` says whether a line goes over no brink; `between` gives the points of the way from one place to another; `upTo` the points of the way from the nearest place of a line to where the row of
 *   a seat begins, from where one goes along that row. Null where there is no way.
 */
export function createBrinkWays({ within, heightAt, isFree = () => true, most = 0.35 }) {
  const corners = within.flat(),
    [[west, east], [north, south]] = [0, 1].map(axis => {
      const all = corners.map(corner => corner[axis]);
      return [Math.min(...all), Math.max(...all)];
    });
  let grid = null; // a room that needs no way round never pays for it
  const isOver = (x, z, height) => Math.abs(heightAt(x, z) - height) > most;
  function isBarred(x, z) {
    if (!within.some(piece => insidePolygon(piece, x, z)) || !isFree(x, z)) return true;
    const height = heightAt(x, z);
    return isOver(x + CELL, z, height) || isOver(x - CELL, z, height) || isOver(x, z + CELL, height) || isOver(x, z - CELL, height);
  }
  const gridOf = () =>
    (grid ??= createWalkGrid({
      ...{ x: (west + east) / 2, z: (north + south) / 2, cellSize: CELL },
      ...{ cells: Math.ceil(Math.max(east - west, south - north) / CELL) + 2, blocked: isBarred, lane: LANE, laneCost: 2 },
    }));

  function isOpen(line) {
    return line.slice(1).every(([bx, bz], i) => {
      const [ax, az] = line[i],
        many = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / FELT));
      let was = heightAt(ax, az);
      for (let k = 1; k <= many; k++) {
        const height = heightAt(ax + ((bx - ax) * k) / many, az + ((bz - az) * k) / many);
        if (Math.abs(height - was) > most) return false;
        was = height;
      }
      return true;
    });
  }
  function between(from, to) {
    const { nearFree, field, down, pull } = gridOf(),
      [first, last] = [from, to].map(([x, z]) => nearFree(x, z));
    if (first < 0 || last < 0) return null;
    const cells = down(first, field([last]));
    return cells && [from, ...pull(cells).map(({ x, z }) => [x, z]), to];
  }
  let known = null; // of the line last asked for: how far each cell is from it
  function upTo(line, [x, z]) {
    const { cellOf, cx, cz, field, down, pull, nearFree } = gridOf();
    if (known?.line !== line) {
      const cells = line.flatMap(([ax, az], i) => {
        const [bx, bz] = line[i + 1] ?? [ax, az],
          many = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / CELL));
        return Array.from({ length: many }, (_, k) => nearFree(ax + ((bx - ax) * k) / many, az + ((bz - az) * k) / many));
      });
      known = { line, far: field([...new Set(cells)].filter(cell => cell >= 0)) };
    }
    const height = heightAt(x, z),
      { far } = known;
    let [best, least] = [-1, Infinity];
    for (let cell = 0; cell < far.length; cell++) {
      if (far[cell] === Infinity) continue;
      const off = Math.hypot(cx(cell) - x, cz(cell) - z);
      if (off < least && Math.abs(heightAt(cx(cell), cz(cell)) - height) < LEVEL) [best, least] = [cell, off];
    }
    const cells = best < 0 ? null : down(best, far);
    return cells && cellOf(x, z) >= 0 ? pull(cells.reverse()).map(point => [point.x, point.z]) : null;
  }
  return { isOpen, between, upTo };
}
