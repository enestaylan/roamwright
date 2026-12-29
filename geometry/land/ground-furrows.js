/**
 * Furrows scraped through the dust on the ground by something dragged along it (`groundFurrowArrays`): the twin tracks of a
 * body's heels, a keel hauled up a beach, the runners of a sledge. Each furrow is a groove cut through to the ground beneath,
 * between two low lips of the dust it pushed aside, laid along a path on the ground and broken now and then where what was
 * dragged lifted or rolled. Its lips and groove are shaped across it, so they catch the light as low relief. Worker-safe.
 *
 * ```js
 * const tracks = groundFurrowArrays({ path: [[0, 0], [3, 1], [7, 0]], ground: groundAt, random: mulberry32(6) });
 * ```
 *
 * @level part
 * @need the tracks of something dragged through the dust: a body, a boat, a log
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';

/** Default shape of dragged furrows: two of them, a pair of heels apart, in pale dust over dark stone. */
export const GROUND_FURROW = Object.freeze({
  furrows: 2, // furrows side by side
  apart: 0.32, // metres between the middles of neighbouring furrows
  width: 0.13, // metres across one furrow, lip to lip
  lip: 0.016, // metres its lips stand over the ground
  groove: 0.002, // metres its groove's floor stands over the ground (just clear of it, to draw over it)
  step: 0.07, // metres between rows along the path
  wander: 0.25, // share of its width a furrow's lips swell and shrink by along it
  breaks: 0.05, // chance at each row that a furrow breaks off for a short way
  dust: Object.freeze([0.36, 0.31, 0.25]), // linear RGB: the dust pushed up in its lips
  floor: Object.freeze([0.05, 0.04, 0.035]), // linear RGB: the ground laid bare in its groove
});

// Across one furrow, from one outer edge to the other: [share of its width from its middle, height (0 ground, 1 lip,
// -1 groove), colour (0 dust, 1 floor)]. The outer edges lie on the ground, so the lips rise out of it.
const PROFILE = [
  [-0.5, 0, 0.15],
  [-0.27, 1, 0],
  [-0.1, -1, 0.85],
  [0.1, -1, 0.85],
  [0.27, 1, 0],
  [0.5, 0, 0.15],
];

/**
 * A path's corners rounded, so furrows `reach` metres either side of it never fold over themselves on the inside of a turn: each
 * corner becomes a curve starting up to `reach` before it and ending as far after (less where a leg is short).
 * @param {number[][]} path - [x, z] corners, in metres.
 * @param {number} reach - Metres from the path's line to the furrows' outer edge.
 * @returns {number[][]} [x, z] points.
 */
function roundCorners(path, reach) {
  const out = [path[0]];
  for (let k = 1; k < path.length - 1; k++) {
    const [px, pz] = path[k - 1],
      [cx, cz] = path[k],
      [nx, nz] = path[k + 1],
      inLen = Math.hypot(cx - px, cz - pz),
      outLen = Math.hypot(nx - cx, nz - cz),
      cut = Math.min(reach * 1.5, inLen / 2, outLen / 2),
      ax = cx + ((px - cx) / inLen) * cut,
      az = cz + ((pz - cz) / inLen) * cut,
      bx = cx + ((nx - cx) / outLen) * cut,
      bz = cz + ((nz - cz) / outLen) * cut;
    // a quadratic curve from a, pulled towards the corner, to b
    for (let i = 0; i <= 8; i++) {
      const t = i / 8,
        u = 1 - t;
      out.push([u * u * ax + 2 * u * t * cx + t * t * bx, u * u * az + 2 * u * t * cz + t * t * bz]);
    }
  }
  out.push(path[path.length - 1]);
  return out;
}

/**
 * The points of a path every `step` metres along it, with the way it runs there.
 * @param {number[][]} path - [x, z] points, in metres.
 * @param {number} step - Metres between points.
 * @returns {{ x: number, z: number, dx: number, dz: number }[]}
 */
function pathRows(path, step) {
  const rows = [];
  let carried = 0; // metres of the last leg past its last row
  for (let k = 0; k < path.length - 1; k++) {
    const [x0, z0] = path[k],
      [x1, z1] = path[k + 1],
      len = Math.hypot(x1 - x0, z1 - z0);
    if (!rows.length) rows.push({ x: x0, z: z0, dx: 0, dz: 0 });
    let d = step - carried;
    for (; d <= len; d += step) rows.push({ x: lerp(x0, x1, d / len), z: lerp(z0, z1, d / len), dx: 0, dz: 0 });
    carried = len - (d - step);
  }
  const [lx, lz] = path[path.length - 1],
    last = rows[rows.length - 1];
  if (Math.hypot(lx - last.x, lz - last.z) > step * 0.3) rows.push({ x: lx, z: lz, dx: 0, dz: 0 });
  for (let i = 0; i < rows.length; i++) {
    const a = rows[Math.max(0, i - 1)],
      b = rows[Math.min(rows.length - 1, i + 1)],
      len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    rows[i].dx = (b.x - a.x) / len;
    rows[i].dz = (b.z - a.z) / len;
  }
  return rows;
}

/**
 * Lay the vertices of furrows dragged along `path` on the ground.
 *
 * @param {object} options
 * @param {number[][]} options.path - The way the furrows run, as [x, z] corners in metres (the middle between them).
 * @param {(x: number, z: number) => number} [options.ground=() => 0] - The ground's height at a point, in metres.
 * @param {() => number} [options.random=mulberry32(1)] - The random source for their wandering and breaks.
 * @param {number} [options.furrows=GROUND_FURROW.furrows] - Furrows side by side.
 * @param {number} [options.apart=GROUND_FURROW.apart] - Metres between neighbouring furrows' middles.
 * @param {number} [options.width=GROUND_FURROW.width] - Metres across one furrow.
 * @param {number} [options.lip=GROUND_FURROW.lip] - Metres its lips stand over the ground.
 * @param {number} [options.groove=GROUND_FURROW.groove] - Metres its groove's floor stands over the ground.
 * @param {number} [options.step=GROUND_FURROW.step] - Metres between rows along the path.
 * @param {number} [options.wander=GROUND_FURROW.wander] - Share of its width it swells and shrinks by.
 * @param {number} [options.breaks=GROUND_FURROW.breaks] - Chance at each row that a furrow breaks off for a short way.
 * @param {number[]} [options.dust=GROUND_FURROW.dust] - Linear RGB of its lips.
 * @param {number[]} [options.floor=GROUND_FURROW.floor] - Linear RGB of its groove.
 * @returns {{ position: Float32Array, normal: Float32Array, color: Float32Array }} Three vertices a triangle, three numbers
 *   each, wound to face up.
 */
export function groundFurrowArrays({
  path,
  ground = () => 0,
  random = mulberry32(1),
  furrows = GROUND_FURROW.furrows,
  apart = GROUND_FURROW.apart,
  width = GROUND_FURROW.width,
  lip = GROUND_FURROW.lip,
  groove = GROUND_FURROW.groove,
  step = GROUND_FURROW.step,
  wander = GROUND_FURROW.wander,
  breaks = GROUND_FURROW.breaks,
  dust = GROUND_FURROW.dust,
  floor = GROUND_FURROW.floor,
}) {
  const rows = pathRows(roundCorners(path, ((furrows - 1) / 2) * apart + width / 2), step),
    across = PROFILE.length,
    pos = [],
    nor = [],
    col = [];
  // Each furrow's rows across, as [x, y, z, nx, ny, nz, r, g, b] per point of the profile; null where it is broken.
  for (let f = 0; f < furrows; f++) {
    const middle = (f - (furrows - 1) / 2) * apart,
      phase = random() * 6.3,
      laid = [];
    let gap = 0;
    for (let i = 0; i < rows.length; i++) {
      if (gap > 0) gap--;
      else if (i > 2 && i < rows.length - 3 && random() < breaks) gap = 2 + Math.floor(random() * 4);
      if (gap > 0) {
        laid.push(null);
        continue;
      }
      const { x, z, dx, dz } = rows[i],
        // the lips swell and shrink along it, and fade into the ground at its ends and where it breaks off
        ends = Math.min(1, i / 3, (rows.length - 1 - i) / 3, gapNear(laid) ? 0.5 : 1),
        swell = 1 + wander * Math.sin(i * 0.37 + phase) * Math.sin(i * 0.11 + phase * 2),
        wide = width * (0.85 + 0.15 * swell),
        rise = lip * swell * ends,
        nx = dz,
        nz = -dx,
        row = [],
        // a point's height over the ground: a lip's as risen here (never under the edges, which lie just over the ground)
        heightOf = ([, height]) => (height > 0 ? Math.max(groove * 0.5, rise * height) : height < 0 ? groove : groove * 0.5);
      for (let k = 0; k < across; k++) {
        const [share, , dark] = PROFILE[k],
          off = middle + share * wide,
          px = x + nx * off,
          pz = z + nz * off,
          h = heightOf(PROFILE[k]);
        // across the furrow the surface leans from the neighbouring points' heights: lips lit on one side, shaded on the other
        const prev = PROFILE[Math.max(0, k - 1)],
          next = PROFILE[Math.min(across - 1, k + 1)],
          slope = (heightOf(next) - heightOf(prev)) / (Math.max(1e-3, next[0] - prev[0]) * wide),
          len = Math.hypot(slope, 1);
        row.push(
          px,
          ground(px, pz) + h,
          pz,
          (-slope * nx) / len,
          1 / len,
          (-slope * nz) / len,
          lerp(dust[0], floor[0], dark),
          lerp(dust[1], floor[1], dark),
          lerp(dust[2], floor[2], dark),
        );
      }
      laid.push(row);
    }
    for (let i = 1; i < laid.length; i++) {
      const before = laid[i - 1],
        after = laid[i];
      if (!before || !after) continue;
      for (let k = 0; k < across - 1; k++) {
        // two triangles of the quad between profile points k and k + 1 of the row before and the row after, wound to face up
        for (const [row, at] of [
          [before, k],
          [after, k],
          [before, k + 1],
          [before, k + 1],
          [after, k],
          [after, k + 1],
        ]) {
          const o = at * 9;
          pos.push(row[o], row[o + 1], row[o + 2]);
          nor.push(row[o + 3], row[o + 4], row[o + 5]);
          col.push(row[o + 6], row[o + 7], row[o + 8]);
        }
      }
    }
  }
  return { position: new Float32Array(pos), normal: new Float32Array(nor), color: new Float32Array(col) };
}

// True if the furrow broke off in the row just laid: its lips start low again after a break.
const gapNear = laid => laid.length > 0 && laid[laid.length - 1] === null;
