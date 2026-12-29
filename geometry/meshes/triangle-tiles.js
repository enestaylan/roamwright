/**
 * Splits a large indexed mesh into tiles of nearby triangles, so that a renderer's frustum test can leave out the tiles a view
 * does not take in. One wide mesh (a land carried past its edge to the horizon, a sea's sheet, a merged spread of statics) has
 * one bound round all of it and is drawn whole from anywhere inside it; split, only the tiles in view are drawn.
 *
 * Plain arrays, so a worker or a Node tool can split as well as the main thread: the triangles are reordered within one index
 * so that each tile is one run of it, and the vertices are left as they are (every tile reads the same attribute buffers).
 *
 * ```js
 * const ground = new THREE.PlaneGeometry(1000, 1000, 100, 100);
 * const { index, tiles } = tileTriangles(ground.index.array, ground.attributes.position.array, { maxTriangles: 2000 });
 * ```
 *
 * @level matter
 * @need a great mesh of which only what is in view is drawn
 * @module
 */
import { atOnce } from '../../runtime/frames/in-steps.js';

const TRIANGLES_A_STEP = 32768; // whose middles are worked out before a step of the splitting ends

/** Triangles to a tile by default: few enough that a view near the mesh draws a small part of it, many enough to keep the calls few. */
export const TILE_TRIANGLES = 8192;

/**
 * The triangles of an index in tiles: each split of a set of triangles halves it at the middle of its centres along the axis
 * those centres spread furthest, until every tile holds at most `maxTriangles`. Each tile is compact (no tile spans the mesh),
 * and the tiles hold nearly equal counts however unevenly the triangles lie (a grid fine along a coast and coarse out to sea).
 * @param {ArrayLike<number>} index - Three vertex numbers to a triangle.
 * @param {ArrayLike<number>} position - Three coordinates to a vertex.
 * @param {object} [options]
 * @param {number} [options.maxTriangles=TILE_TRIANGLES] - The most triangles a tile holds.
 * @param {number} [options.start=0] - The first index entry to split (a draw range's start).
 * @param {number} [options.count] - Index entries to split from `start` (a draw range's count); the rest of the index by default.
 * @returns {{ index: Uint16Array | Uint32Array, tiles: { start: number, count: number, min: number[], max: number[] }[] }}
 * `index`: the triangles of the range, reordered tile by tile (the same type as `index` when it is a typed array); each tile's
 * `start` and `count` are index entries into it, and `min`/`max` the box round its vertices.
 */
export function tileTriangles(index, position, options) {
  return atOnce(tileTrianglesWork(index, position, options));
}

/**
 * The same tiles as {@link tileTriangles}, in steps (runtime/frames/in-steps.js), for a mesh split while the page draws: the million
 * corners of a merged spread are a few frames' work.
 * @param {ArrayLike<number>} index - Three vertex numbers to a triangle.
 * @param {ArrayLike<number>} position - Three coordinates to a vertex.
 * @param {object} [options]
 * @param {number} [options.maxTriangles=TILE_TRIANGLES] - The most triangles a tile holds.
 * @param {number} [options.start=0] - The first index entry to split.
 * @param {number} [options.count] - Index entries to split from `start`; the rest of the index by default.
 * @returns {Generator<void, ReturnType<typeof tileTriangles>>}
 */
export function* tileTrianglesWork(index, position, { maxTriangles = TILE_TRIANGLES, start = 0, count } = {}) {
  const entries = Math.min(count ?? index.length - start, index.length - start),
    triangles = Math.floor(entries / 3),
    centre = new Float32Array(triangles * 3),
    order = new Uint32Array(triangles);
  for (let t = 0; t < triangles; t++) {
    order[t] = t;
    for (let corner = 0; corner < 3; corner++) {
      const v = index[start + t * 3 + corner] * 3;
      centre[t * 3] += position[v] / 3;
      centre[t * 3 + 1] += position[v + 1] / 3;
      centre[t * 3 + 2] += position[v + 2] / 3;
    }
    if (t % TRIANGLES_A_STEP === TRIANGLES_A_STEP - 1) yield;
  }
  const runs = [];
  yield* splitRun(order, 0, triangles, centre, Math.max(1, Math.floor(maxTriangles)), runs);
  const Kind = ArrayBuffer.isView(index) && !(index instanceof Float32Array) ? index.constructor : Uint32Array,
    out = new Kind(triangles * 3),
    tiles = [];
  let written = 0;
  for (const [from, to] of runs) {
    const min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity],
      tileStart = written;
    for (let k = from; k < to; k++)
      for (let corner = 0; corner < 3; corner++) {
        const vertex = index[start + order[k] * 3 + corner];
        out[written++] = vertex;
        for (let axis = 0; axis < 3; axis++) {
          const value = position[vertex * 3 + axis];
          if (value < min[axis]) min[axis] = value;
          if (value > max[axis]) max[axis] = value;
        }
      }
    tiles.push({ start: tileStart, count: written - tileStart, min, max });
    yield;
  }
  return { index: out, tiles };
}

/** Points to a tile by default (`tilePoints`): instances of a model stood over a wide ground, a few dozen to a draw. */
export const TILE_POINTS = 48;

/**
 * Points (an instanced model's places) in tiles of nearby points, split as `tileTriangles` splits triangles: each split halves a
 * set at the middle of its points along the axis they spread furthest, until every tile holds at most `maxPoints`.
 * @param {ArrayLike<number>} points - Three coordinates to a point.
 * @param {object} [options]
 * @param {number} [options.maxPoints=TILE_POINTS] - The most points a tile holds.
 * @param {number} [options.count] - Points to split, from the first; all of them by default.
 * @returns {{ order: Uint32Array, tiles: { start: number, count: number }[] }} `order`: the points' numbers, tile by tile; each
 * tile's `start` and `count` are places in it.
 */
export function tilePoints(points, { maxPoints = TILE_POINTS, count } = {}) {
  const n = Math.min(count ?? Math.floor(points.length / 3), Math.floor(points.length / 3)),
    order = new Uint32Array(n),
    runs = [];
  for (let k = 0; k < n; k++) order[k] = k;
  atOnce(splitRun(order, 0, n, points, Math.max(1, Math.floor(maxPoints)), runs));
  return { order, tiles: runs.map(([from, to]) => ({ start: from, count: to - from })) };
}

// Halves order[from, to) at its median centre along the widest axis of the centres, until each run fits, appending [from, to)
// runs in order. Iterative over an explicit stack, so a very large mesh cannot overflow the call stack. A step to each halving.
function* splitRun(order, from, to, centre, most, runs) {
  const stack = [[from, to]];
  while (stack.length) {
    const [start, end] = stack.pop();
    if (end - start <= most) {
      runs.push([start, end]);
      continue;
    }
    const low = [Infinity, Infinity, Infinity],
      high = [-Infinity, -Infinity, -Infinity];
    for (let k = start; k < end; k++)
      for (let axis = 0; axis < 3; axis++) {
        const value = centre[order[k] * 3 + axis];
        if (value < low[axis]) low[axis] = value;
        if (value > high[axis]) high[axis] = value;
      }
    let axis = 0;
    for (let other = 1; other < 3; other++) if (high[other] - low[other] > high[axis] - low[axis]) axis = other;
    const middle = (start + end) >> 1;
    selectNth(order, start, end - 1, middle, centre, axis);
    // the second half is pushed first, so that runs come out in the order the halves were split
    stack.push([middle, end], [start, middle]);
    yield;
  }
}

// Partially sorts order[left..right] so that order[nth] holds the triangle whose centre on `axis` would stand there sorted, with
// no smaller centre after it and no larger before it (Hoare's selection).
function selectNth(order, left, right, nth, centre, axis) {
  while (right > left) {
    const pivot = centre[order[(left + right) >> 1] * 3 + axis];
    let i = left,
      j = right;
    while (i <= j) {
      while (centre[order[i] * 3 + axis] < pivot) i++;
      while (centre[order[j] * 3 + axis] > pivot) j--;
      if (i <= j) {
        const swap = order[i];
        order[i] = order[j];
        order[j] = swap;
        i++;
        j--;
      }
    }
    if (nth <= j) right = j;
    else if (nth >= i) left = i;
    else return;
  }
}
