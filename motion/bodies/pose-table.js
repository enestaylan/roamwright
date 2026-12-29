/**
 * Many poses of one body in one table a graphics card can read: each point of each pose in two whole numbers of 32 bits, its place in
 * three times 14 bits of the box round all the poses and the way it faces in two times 11 (folded onto an octahedron). Half of what plain
 * positions and normals take, and finer than a fifth of a millimetre on a beast of three metres. Worker-safe.
 *
 * ```js
 * const pose = lift => ({ position: new Float32Array([0, lift, 0, 1, lift, 0, 0, lift, 1]), normal: new Int8Array([0, 127, 0, 0, 0, 127, 0, 0, 0, 127, 0, 0]) });
 * const table = packPoseTable([pose(0), pose(0.2)]);
 * const [x, y, z] = tablePoint(table, 1, 0); // the second pose's first point
 * ```
 *
 * @level matter
 * @need a gait stored for the graphics card, so that a thousand can walk
 * @module
 */
import { atOnce } from '../../runtime/frames/in-steps.js';

const PLACE = 16383, // the greatest 14-bit number
  FACING = 2047, // and the greatest of 11 bits
  WIDEST = 2048; // texels in a row at most

/**
 * @typedef {object} PoseTable
 * @property {Uint32Array} data Two numbers a texel, row by row: point p of pose k is texel `k * vertices + p`.
 * @property {number} width Texels in a row.
 * @property {number} height Rows.
 * @property {number} vertices Points of the body.
 * @property {number[]} low The least corner of the box round every pose, metres.
 * @property {number[]} span How far that box reaches from there, metres.
 */

/**
 * Packs posed copies of one body into one table.
 * @param {Array<{ position: Float32Array, normal: Int8Array }>} poses In order, each with the same points.
 * @param {ArrayLike<number> | null} [notes=null] A whole number for each point, kept in the first of its two after the last pose: which leg it
 *   goes with (motion/animals/leg-weights.js). A card has few places for what a point brings along by itself.
 * @returns {PoseTable}
 */
export const packPoseTable = (poses, notes = null) => atOnce(packPoseWork(poses, notes));

/**
 * The same as work in steps (runtime/frames/in-steps.js), two short ones for each pose: a dense body's poses, all packed in one go while the page draws,
 * would hold a frame.
 * @param {Array<{ position: Float32Array, normal: Int8Array }>} poses As `packPoseTable` takes them, and
 * @param {ArrayLike<number> | null} [notes=null] these.
 * @returns {Generator<void, PoseTable>}
 * @example
 * ```js
 * import { packPoseWork } from 'roamwright/motion/bodies/pose-table.js';
 * import { inBreaths } from 'roamwright/runtime/frames/in-steps.js';
 * import { nextFrame } from 'roamwright/runtime/frames/frame-yield.js';
 *
 * const pose = { position: new Float32Array(9), normal: new Int8Array(9) };
 * const table = await inBreaths(packPoseWork([pose, pose]), nextFrame);
 * ```
 */
export function* packPoseWork(poses, notes = null) {
  const vertices = poses[0].position.length / 3,
    points = vertices * (poses.length + (notes ? 1 : 0)),
    width = Math.min(WIDEST, Math.max(1, vertices)),
    height = Math.max(1, Math.ceil(points / width)),
    data = new Uint32Array(width * height * 2),
    low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  for (const { position } of poses) {
    for (let i = 0; i < position.length; i++) {
      const axis = i % 3;
      if (position[i] < low[axis]) low[axis] = position[i];
      if (position[i] > high[axis]) high[axis] = position[i];
    }
    yield;
  }
  const span = low.map((least, axis) => (high[axis] > least ? high[axis] - least : 1));
  let to = 0;
  for (const { position, normal } of poses) {
    for (let i = 0; i < position.length; i += 3) {
      const x = Math.round(((position[i] - low[0]) / span[0]) * PLACE),
        y = Math.round(((position[i + 1] - low[1]) / span[1]) * PLACE),
        z = Math.round(((position[i + 2] - low[2]) / span[2]) * PLACE),
        facing = foldNormal(normal[i], normal[i + 1], normal[i + 2]);
      data[to++] = x | (y << 14) | ((z & 15) << 28);
      data[to++] = (z >> 4) | (facing << 10);
    }
    yield;
  }
  if (notes) for (let i = 0; i < vertices; i++, to += 2) data[to] = notes[i];
  if (!points) low.fill(0);
  return { data, width, height, vertices, low, span };
}

// A direction on the octahedron |x| + |y| + |z| = 1, its lower half folded out over the corners: two numbers of 11 bits side by side.
function foldNormal(x, y, z) {
  const size = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let u = x / size,
    v = y / size;
  if (z < 0) {
    const across = u;
    u = (1 - Math.abs(v)) * (across < 0 ? -1 : 1);
    v = (1 - Math.abs(across)) * (v < 0 ? -1 : 1);
  }
  return Math.round((u * 0.5 + 0.5) * FACING) | (Math.round((v * 0.5 + 0.5) * FACING) << 11);
}

/**
 * Where a point of a pose is, read back as the card reads it (`rendering/bodies/pose-table.js`).
 * @param {PoseTable} table
 * @param {number} pose Its number.
 * @param {number} vertex The point's.
 * @param {number[]} [out] x, y, z in metres, then the way it faces.
 * @returns {number[]}
 */
export function tablePoint({ data, vertices, low, span }, pose, vertex, out = []) {
  const at = (pose * vertices + vertex) * 2,
    first = data[at],
    second = data[at + 1];
  out[0] = low[0] + ((first & PLACE) / PLACE) * span[0];
  out[1] = low[1] + (((first >>> 14) & PLACE) / PLACE) * span[1];
  out[2] = low[2] + (((first >>> 28) | ((second & 1023) << 4)) / PLACE) * span[2];
  let u = (((second >>> 10) & FACING) / FACING) * 2 - 1,
    v = ((second >>> 21) / FACING) * 2 - 1;
  const z = 1 - Math.abs(u) - Math.abs(v),
    folded = Math.max(-z, 0);
  u += u >= 0 ? -folded : folded;
  v += v >= 0 ? -folded : folded;
  const size = Math.hypot(u, v, z) || 1;
  out[3] = u / size;
  out[4] = v / size;
  out[5] = z / size;
  return out;
}
