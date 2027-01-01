/**
 * Ways through a room whose floor has brinks, raised rows, a stage, a sunken court, or whose walls stand between two places of it. A straight way that would go over a brink or through a wall goes
 * round it instead, by the steps, aisles and doors there are.
 *
 * ```js
 * const heightAt = (x, z) => (x > 2 && z > 1 ? 1 : x > 2 ? Math.max(0, z + 1) / 2 : 0); // a platform with a ramp up to it
 * const floor = createBrinkWays({ within: [[[0, -4], [0, 4], [6, 4], [6, -4]]], heightAt });
 * floor.isOpen([[1, 3], [5, 3]]); // false: there is a brink between
 * floor.between([1, 3], [5, 3]); // by the ramp
 * ```
 *
 * @level part
 * @need people who come to their seats in a raked hall by its aisles, not over a rail or a brink
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';
import { createWalkGrid } from '../solids/walk-grid.js';

const CELL = 0.25, // metres a side of a cell of the grid
  FELT = 0.1, // metres between two places at which the floor is felt
  LANE = 0.9, // metres of clearance under which a way is counted narrow
  LEAST = 8, // cells of a place that counts
  LEVEL = 0.1, // metres between two places of one row
  AWAY = 1e3; // how much farther a place counts for each LEVEL it lies above or below the row

// The cells of a grid that join, side by side, to a place one can turn round in: no gap behind a cupboard.
function wideCells(free, across) {
  const seen = new Uint8Array(free.length),
    all = [];
  for (let from = 0; from < free.length; from++) {
    if (!free[from] || seen[from]) continue;
    const part = [from];
    seen[from] = 1;
    for (const cell of part)
      for (const next of [cell - 1, cell + 1, cell - across, cell + across])
        if (free[next] && !seen[next]) {
          seen[next] = 1;
          part.push(next);
        }
    if (part.length >= LEAST) for (const cell of part) all.push(cell);
  }
  return all;
}

/**
 * @param {object} o
 * @param {number[][][]} o.within The room's floor as convex pieces, metres.
 * @param {(x: number, z: number) => number} o.heightAt The height of what one walks on there, metres.
 * @param {(x: number, z: number) => boolean} [o.isFree] Whether somebody can stand there: no wall, desk or rail.
 * @param {(x: number, z: number) => boolean} [o.isTight] Whether somebody could squeeze by there: asked where there is no other way.
 * @param {(x: number, z: number) => boolean} [o.isShut] Whether a wall is there, which no way goes through, however thin.
 * @param {number} [o.most=0.35] The highest step a way takes, metres.
 * @returns {{ isOpen: (line: number[][]) => boolean, isWalled: (line: number[][]) => boolean, standAt: (place: number[]) => number[], between: (from: number[], to: number[]) => number[][] | null, upTo: (lines: number[][][], place: number[]) => number[][] | null }}
 *   `isOpen` says whether a line goes over no brink and through no wall, `isWalled` whether it goes through one; `standAt` gives a place back, or where a wall or a well is there the nearest one can come to it; `between` gives the points of the way from one place to another; `upTo` the points of the way from the nearest place of any of the lines to where the row of
 *   a seat begins, from where one goes along that row. Null where there is no way.
 */
export function createBrinkWays({ within, heightAt, isFree = () => true, isTight = isFree, isShut = () => false, most = 0.35 }) {
  const corners = within.flat(),
    [[west, east], [north, south]] = [0, 1].map(axis => {
      const all = corners.map(corner => corner[axis]);
      return [Math.min(...all), Math.max(...all)];
    });
  const grids = new Map(); // a room that needs no way round never pays for one
  const isOver = (x, z, height) => Math.abs(heightAt(x, z) - height) > most;
  function isBarred(x, z, hasRoom) {
    if (!within.some(piece => insidePolygon(piece, x, z)) || !hasRoom(x, z)) return true;
    const height = heightAt(x, z);
    return isOver(x + CELL, z, height) || isOver(x - CELL, z, height) || isOver(x, z + CELL, height) || isOver(x, z - CELL, height);
  }
  function gridOf(hasRoom = isFree) {
    if (grids.has(hasRoom)) return grids.get(hasRoom);
    const cells = Math.ceil(Math.max(east - west, south - north) / CELL) + 2,
      grid = createWalkGrid({
        ...{ x: (west + east) / 2, z: (north + south) / 2, cellSize: CELL },
        ...{ cells, blocked: (x, z) => isBarred(x, z, hasRoom), lane: LANE, laneCost: 2 },
      });
    grids.set(hasRoom, { ...grid, places: wideCells(grid.free, cells) });
    return grids.get(hasRoom);
  }
  // The cell nearest to a place, of those one can walk between: beside a column or a stair's well where the place itself is barred.
  function cellBy({ places, cx, cz }, [x, z]) {
    let [best, least] = [-1, Infinity];
    for (const cell of places) {
      const off = Math.hypot(cx(cell) - x, cz(cell) - z);
      if (off < least) [best, least] = [cell, off];
    }
    return best;
  }
  function standAt(place) {
    if (!isShut(...place)) return place;
    const grid = gridOf(),
      cell = cellBy(grid, place);
    return cell < 0 ? place : [grid.cx(cell), grid.cz(cell)];
  }

  // Whether what is asked holds all along a line, of a place and the height of the one felt before it.
  function isAlong(line, holds) {
    let was = heightAt(...line[0]);
    const holdsAt = (x, z) => {
      const height = heightAt(x, z),
        does = holds(x, z, Math.abs(height - was));
      was = height;
      return does;
    };
    return (
      holdsAt(...line[0]) &&
      line.slice(1).every(([bx, bz], i) => {
        const [ax, az] = line[i],
          many = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / FELT));
        for (let k = 1; k <= many; k++) if (!holdsAt(ax + ((bx - ax) * k) / many, az + ((bz - az) * k) / many)) return false;
        return true;
      })
    );
  }
  const isOpen = line => isAlong(line, (x, z, step) => step <= most && !isShut(x, z)),
    isWalled = line => !isAlong(line, (x, z) => !isShut(x, z));
  const between = (from, to) => wayOver(gridOf(), from, to) ?? (isTight === isFree ? null : wayOver(gridOf(isTight), from, to));
  function wayOver(grid, from, to) {
    const { field, down, pull } = grid,
      [first, last] = [from, to].map(place => cellBy(grid, place));
    if (first < 0) return null;
    const cells = down(first, field([last])),
      way = cells && [from, ...pull(cells).map(({ x, z }) => [x, z]), to];
    return way && isOpen(way) ? way : null;
  }
  let known = null; // of the lines last asked for: how far each cell is from the nearest of them
  function upTo(lines, [x, z]) {
    const { cellOf, cx, cz, field, down, pull, nearFree } = gridOf();
    if (known?.lines !== lines) {
      const cells = lines.flatMap(line =>
        line.flatMap(([ax, az], i) => {
          const [bx, bz] = line[i + 1] ?? [ax, az],
            many = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / CELL));
          return Array.from({ length: many }, (_, k) => nearFree(ax + ((bx - ax) * k) / many, az + ((bz - az) * k) / many));
        }),
      );
      known = { lines, far: field([...new Set(cells)].filter(cell => cell >= 0)) };
    }
    const height = heightAt(x, z),
      { far } = known;
    // The nearest place come to at the row's own level; where there is none, as the lowest step of an aisle beside a parapet, the nearest one step from it.
    let [best, least] = [-1, Infinity];
    for (let cell = 0; cell < far.length; cell++) {
      if (far[cell] === Infinity) continue;
      const off = Math.hypot(cx(cell) - x, cz(cell) - z),
        apart = Math.abs(heightAt(cx(cell), cz(cell)) - height),
        rank = apart < LEVEL ? off : apart <= most ? off + AWAY * Math.ceil(apart / LEVEL) : Infinity;
      if (rank < least) [best, least] = [cell, rank];
    }
    const cells = best < 0 ? null : down(best, far);
    return cells && cellOf(x, z) >= 0 ? pull(cells.reverse()).map(point => [point.x, point.z]) : null;
  }
  return { isOpen, isWalled, standAt, between, upTo };
}
