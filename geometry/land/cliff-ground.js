/**
 * The ground about the faces of cliffs: which columns lie over a place, the height of the face there, and how far the land's own
 * points are drawn lower so that none of the old wall stands out through the rock. For `geometry/land/cliff-faces.js`. Plain
 * arithmetic, the same on a page and in a worker.
 *
 * @level place
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';
import { STANDS } from './cliff-columns.js';

/** The height given for a place over which no face lies. */
export const NO_FACE = -Infinity;

const CELL = 8, // metres to a cell of the ground, in what finds the columns over a place
  UNDER = 0.8, // metres the land is brought under a face,
  DEEPEST = 12, // and metres a point of it may go below the lowest of the face about it
  TURNS = 4, // times it is gone over, a corner lowered for one place being too high still for another
  FINE = 2.5, // metres between the places it is asked of on the way in or out
  LEAST_SHARE = 0.12, // a corner that hardly bears on a place is not sent to the depths for it
  COARSEST = 2, // the coarsest level of the land's mesh, by halvings, that is drawn lower under a face
  BESIDE = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, -1],
    [-1, 1],
  ]; // prettier-ignore -- the neighbours a point of the land's mesh shares triangles with

/**
 * @typedef {import('./cliff-columns.js').CliffColumn} CliffColumn
 * @typedef {import('./cliff-faces.js').LandSheet} LandSheet
 */

// The height at (x, z) of the triangle between three corners, each `[column, row]` of a pair of columns; NO_FACE where it is not over it.
function triangleHeight(x, z, [first, firstRow], [second, secondRow], [third, thirdRow]) {
  const ax = first.x + first.nx * first.out[firstRow] - x,
    az = first.z + first.nz * first.out[firstRow] - z,
    bx = second.x + second.nx * second.out[secondRow] - x,
    bz = second.z + second.nz * second.out[secondRow] - z,
    cx = third.x + third.nx * third.out[thirdRow] - x,
    cz = third.z + third.nz * third.out[thirdRow] - z,
    whole = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
  if (Math.abs(whole) < 1e-6) return NO_FACE;
  const firstShare = (bx * cz - bz * cx) / whole,
    secondShare = (cx * az - cz * ax) / whole,
    thirdShare = 1 - firstShare - secondShare;
  if (firstShare < -1e-6 || secondShare < -1e-6 || thirdShare < -1e-6) return NO_FACE;
  return first.height[firstRow] * firstShare + second.height[secondRow] * secondShare + third.height[thirdRow] * thirdShare;
}
// The height at (x, z) of the face between two columns, off the triangles that are drawn: of those over it, the highest.
function pairHeight(left, right, x, z) {
  let best = NO_FACE;
  for (let row = 0; row + 1 < left.out.length; row++)
    best = Math.max(
      best,
      triangleHeight(x, z, [left, row], [right, row], [left, row + 1]),
      triangleHeight(x, z, [right, row], [right, row + 1], [left, row + 1]),
    );
  return best;
}
const cellOf = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);

// The columns over each cell of the ground, two and two, of these lists of columns side by side.
function columnCells(lists) {
  const cells = new Map();
  for (const columns of lists)
    for (let i = 0; i + 1 < columns.length; i++) {
      const pair = [columns[i], columns[i + 1]],
        over = new Set();
      if (Math.min(pair[0].laid, pair[1].laid) < STANDS) continue;
      // every cell the ground between the two may touch, a few metres of it at a time
      const last = Math.max(...pair.map(({ out }) => out.at(-1)));
      for (let at = Math.min(...pair.map(({ out }) => out[0])); at < last; at += CELL / 2) {
        const ends = pair.flatMap(({ x, z, nx, nz }) => [at, at + CELL / 2].map(far => [x + nx * far, z + nz * far])),
          [xs, zs] = [0, 1].map(axis => ends.map(end => Math.floor(end[axis] / CELL)));
        for (let a = Math.min(...xs); a <= Math.max(...xs); a++)
          for (let b = Math.min(...zs); b <= Math.max(...zs); b++) over.add(a * 65536 + b);
      }
      for (const cell of over) {
        const list = cells.get(cell);
        if (list) list.push(...pair);
        else cells.set(cell, pair.slice());
      }
    }
  return cells;
}
// The box of the ground some columns lie over, as [west, north, east, south].
function boxOver(columns) {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { x, z, nx, nz, out } of columns) {
    let least = Infinity,
      most = -Infinity;
    for (let row = 0; row < out.length; row++) {
      if (out[row] < least) least = out[row];
      if (out[row] > most) most = out[row];
    }
    box[0] = Math.min(box[0], x + nx * least, x + nx * most);
    box[1] = Math.min(box[1], z + nz * least, z + nz * most);
    box[2] = Math.max(box[2], x + nx * least, x + nx * most);
    box[3] = Math.max(box[3], z + nz * least, z + nz * most);
  }
  return box;
}
// The highest of the faces over a place, or NO_FACE.
function faceHeight(cells, x, z) {
  const list = cells.get(cellOf(x, z));
  if (!list) return NO_FACE;
  let best = NO_FACE;
  for (let i = 0; i < list.length; i += 2) {
    const left = list[i],
      right = list[i + 1],
      aside = column => (x - column.x) * column.nz - (z - column.z) * column.nx;
    if (aside(left) * aside(right) <= 0) best = Math.max(best, pairHeight(left, right, x, z));
  }
  return best;
}
/**
 * What the faces of the other cliffs make of a place: where two cliffs' faces lie one over the other the land under them is drawn
 * far lower, and what is seen there is the other face.
 * @param {{ columns: CliffColumn[], cliff: number }[]} faces - The faces of all cliffs, their columns laid, and which cliff each is of.
 * @returns {(cliff: number, x: number, z: number) => number} The highest face at a place that is not of that cliff, or
 *   {@link NO_FACE}.
 */
export function otherFaces(faces) {
  const boxes = faces.map(({ columns }) => boxOver(columns)),
    cells = faces.map(() => null);
  return (cliff, x, z) => {
    let best = NO_FACE;
    for (let i = 0; i < faces.length; i++) {
      const [west, north, east, south] = boxes[i];
      if (faces[i].cliff === cliff || x < west || x > east || z < north || z > south) continue;
      cells[i] ??= columnCells([faces[i].columns]);
      best = Math.max(best, faceHeight(cells[i], x, z));
    }
    return best;
  };
}
// How low a point of the land may be drawn near a place for a wall that is kept there, or -Infinity where none is.
function keptNear(cells, x, z) {
  const list = cells.get(cellOf(x, z)) ?? [];
  let most = -Infinity;
  for (let i = 0; i < list.length; i++) most = Math.max(most, list[i].kept);
  return most;
}

/**
 * The land's heights, lowered under the faces laid over it until its mesh stands out through none of them. Each face is left the
 * points it lowered (`points`) and by how many metres (`metres`).
 * @param {{ columns: CliffColumn[], points: Uint32Array, metres: Float32Array }[]} faces - The faces, their columns laid.
 * @param {LandSheet} sheet - The land's baked sheet.
 * @returns {Float32Array} The heights as they are drawn under the faces.
 */
export function lowerUnder(faces, { x0, z0, spacing, stride, heights }) {
  const cells = columnCells(faces.map(face => face.columns)),
    lowered = new Float32Array(heights),
    rows = heights.length / stride,
    least = new Map();
  // How low a point may be drawn: a little below the lowest of the face about it where faces lie over it and its neighbours; as
  // low as the highest neighbour that lies open, whose ground would be cut into otherwise; and not at all where it lies open itself.
  const leastOf = k => {
    let low = least.get(k);
    if (low !== undefined) return low;
    const x = x0 + (k % stride) * spacing,
      z = z0 + Math.floor(k / stride) * spacing,
      face = faceHeight(cells, x, z);
    let open = face === NO_FACE ? heights[k] : -Infinity;
    low = Math.min(heights[k], face);
    for (const [i, j] of BESIDE) {
      const beside = heights[k + i + j * stride],
        over = faceHeight(cells, x + i * spacing, z + j * spacing);
      if (over === NO_FACE) open = Math.max(open, beside);
      else {
        const between = faceHeight(cells, x + (i * spacing) / 2, z + (j * spacing) / 2);
        low = Math.min(low, over, between === NO_FACE ? over : between);
      }
    }
    open = Math.max(open, keptNear(cells, x, z)); // a wall that is kept leans as the points over it stand
    low = Math.min(heights[k], Math.max(low - DEEPEST, open));
    least.set(k, low);
    return low;
  };
  // The land's triangle at a place is brought down to height `y` there, its highest corners first and all to one level.
  const bring = (x, z, y, touched) => {
    const across = (x - x0) / spacing,
      along = (z - z0) / spacing,
      column = Math.floor(across),
      line = Math.floor(along),
      fx = across - column,
      fz = along - line,
      k = line * stride + column;
    if (column < 1 || line < 1 || column > stride - 3 || line > rows - 3) return;
    const corners =
        fx + fz <= 1
          ? [[k, 1 - fx - fz], [k + 1, fx], [k + stride, fz]] // prettier-ignore
          : [[k + stride + 1, fx + fz - 1], [k + 1, 1 - fz], [k + stride, 1 - fx]]; // prettier-ignore
    let over = corners.reduce((sum, [corner, share]) => sum + share * lowered[corner], 0) - y;
    if (over <= 0) return;
    const down = corners.filter(([corner]) => lowered[corner] > leastOf(corner)).sort((one, other) => lowered[other[0]] - lowered[one[0]]);
    let share = 0;
    for (let i = 0; i < down.length && over > 1e-3; i++) {
      share += down[i][1];
      const level = lowered[down[i][0]],
        next = i + 1 < down.length ? lowered[down[i + 1][0]] : -Infinity,
        step = Math.min(
          level - next,
          over / Math.max(share, LEAST_SHARE),
          level - Math.max(...down.slice(0, i + 1).map(([corner]) => leastOf(corner))),
        );
      if (step <= 0) continue; // two corners at one height go down together
      for (let j = 0; j <= i; j++) {
        lowered[down[j][0]] = level - step;
        touched.add(down[j][0]);
      }
      over -= step * share;
    }
  };
  for (const face of faces) {
    const { columns } = face,
      touched = new Set();
    for (let turn = 0; turn < TURNS * (columns.length - 1); turn++) {
      const left = columns[turn % (columns.length - 1)],
        right = columns[(turn % (columns.length - 1)) + 1];
      if (Math.min(left.laid, right.laid) < STANDS) continue;
      for (let row = 1; row + 1 < left.out.length; row++) {
        const at = (column, part) => {
            const metres = lerp(column.out[row], column.out[row + 1], part);
            return [
              column.x + column.nx * metres,
              column.z + column.nz * metres,
              lerp(column.height[row], column.height[row + 1], part) - UNDER,
            ];
          },
          parts = Math.max(1, Math.ceil(Math.abs(left.out[row + 1] - left.out[row]) / FINE)); // the rows on the top lie far apart
        for (let k = 0; k < parts; k++) {
          const here = at(left, k / parts),
            beside = at(right, k / parts);
          bring(...here, touched);
          bring((here[0] + beside[0]) / 2, (here[1] + beside[1]) / 2, (here[2] + beside[2]) / 2, touched);
        }
      }
    }
    face.points = Uint32Array.from(touched);
    face.metres = Float32Array.from(face.points, k => heights[k] - lowered[k]);
  }
  return lowered;
}

/**
 * What stands on the faces adopted over a land.
 * @returns {{ adopt: (faces: object[], sheet: LandSheet) => void, heightAt: (x: number, z: number) => number,
 *   groundAt: (x: number, z: number) => number, sunkAt: (k: number, lod?: number) => number, forget: () => void }}
 *   The readers of `CliffFaces` (`geometry/land/cliff-faces.js`), which says what each gives.
 */
export function createCliffGround() {
  let laidOver = [], // each face's columns, the box of the ground they lie over, and once something is asked there their cells
    sunk = new Map(), // metres each point of the sheet is drawn lower
    under = null; // the sheet itself
  function forget() {
    laidOver = [];
    sunk = new Map();
    under = null;
  }
  function adopt(faces, sheet) {
    forget();
    under = sheet;
    laidOver = faces.map(({ columns }) => ({ columns, box: boxOver(columns), cells: null }));
    for (const { points, metres } of faces) points.forEach((k, i) => sunk.set(k, Math.max(sunk.get(k) ?? 0, metres[i])));
  }
  function heightAt(x, z) {
    let best = NO_FACE;
    for (let i = 0; i < laidOver.length; i++) {
      const face = laidOver[i],
        [west, north, east, south] = face.box;
      if (x < west || x > east || z < north || z > south) continue;
      face.cells ??= columnCells([face.columns]);
      best = Math.max(best, faceHeight(face.cells, x, z));
    }
    return best;
  }
  function sunkAt(k, lod = 0) {
    if (!sunk.size || lod > COARSEST) return 0;
    if (lod === 0) return sunk.get(k) ?? 0;
    // a coarse triangle spans points that are lowered between its corners: each corner goes as low as the lowest near it
    const { heights, stride } = under,
      reach = 1 << (lod - 1);
    let low = Infinity;
    for (let j = -reach; j <= reach; j++)
      for (let i = -reach; i <= reach; i++) {
        const metres = sunk.get(k + i + j * stride);
        if (metres) low = Math.min(low, heights[k + i + j * stride] - metres);
      }
    return Math.max(0, heights[k] - low);
  }
  function groundAt(x, z) {
    const face = heightAt(x, z);
    if (face === NO_FACE || !sunk.size) return face;
    const { heights, stride, spacing } = under,
      column = Math.floor((x - under.x0) / spacing),
      line = Math.floor((z - under.z0) / spacing),
      k = line * stride + column,
      fx = (x - under.x0) / spacing - column,
      fz = (z - under.z0) / spacing - line,
      drawn = at => heights[at] - (sunk.get(at) ?? 0),
      right = drawn(k + 1),
      below = drawn(k + stride);
    // the triangle of the land's mesh, as it is drawn
    const land =
      fx + fz <= 1
        ? drawn(k) * (1 - fx - fz) + right * fx + below * fz
        : drawn(k + stride + 1) * (fx + fz - 1) + right * (1 - fz) + below * (1 - fx);
    return Math.max(face, land);
  }
  return { adopt, heightAt, groundAt, sunkAt, forget };
}
