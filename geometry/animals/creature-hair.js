/**
 * Long hair on a creature's body (creature-field.js): each strand is rooted in the skin and falls as hair falls, bending over under its own
 * weight and lying on whatever of the body it meets, never through it. A strand is drawn as a thin ribbon running out to a point.
 *
 * @level part
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';

const STILL = 1e-3, // the step a slope of the field is read over
  ROUND = 0.42; // how far a ribbon's two edges turn away from each other, so that it takes light as a lock of hair does

/**
 * The way out of the body at a point, as a unit vector written into `out`.
 *
 * @param {object} field The creature's shape as a field.
 * @param {number} x The point; `y` and `z` likewise.
 * @param {number} y
 * @param {number} z
 * @returns {number} How far the point is from the skin, less than 0 inside.
 */
function wayOut(field, x, y, z, out) {
  const d = field.at(x, y, z),
    gx = field.at(x + STILL, y, z) - d,
    gy = field.at(x, y + STILL, z) - d,
    gz = field.at(x, y, z + STILL) - d,
    l = Math.hypot(gx, gy, gz) || 1;
  out[0] = gx / l;
  out[1] = gy / l;
  out[2] = gz / l;
  return d;
}

/**
 * Lets a strand fall.
 * @param {object} field The body it grows on.
 * @param {number[]} root
 * @param {number[]} start The direction it leaves the skin in.
 * @param {object} o
 * @param {number} o.length
 * @param {number} o.steps
 * @param {number} o.weight How soon it bends over: 1 within about its own length's quarter.
 * @param {number} o.off How far off the skin it lies.
 * @param {number[]} [o.comb] A direction it is drawn towards along its length.
 * @returns {{ points: number[][], outs: number[][] }} Its points, and the way out of the body at each.
 */
function fallStrand(field, root, start, { length, steps, weight, off, comb = null }) {
  const step = length / steps,
    point = root.slice(),
    direction = start.slice(),
    n = [0, 1, 0],
    points = [root.slice()],
    outs = [];
  wayOut(field, point[0], point[1], point[2], n);
  outs.push(n.slice());
  for (let s = 1; s <= steps; s++) {
    direction[1] -= (weight * 4) / steps;
    if (comb) for (let c = 0; c < 3; c++) direction[c] += comb[c] / steps;
    const l = Math.hypot(direction[0], direction[1], direction[2]) || 1;
    for (let c = 0; c < 3; c++) point[c] += (direction[c] / l) * step;
    const gap = off * Math.min(1, 0.6 + s / steps),
      deep = gap - wayOut(field, point[0], point[1], point[2], n);
    if (deep > 0) for (let c = 0; c < 3; c++) point[c] += n[c] * deep;
    const from = points[s - 1];
    for (let c = 0; c < 3; c++) direction[c] = (point[c] - from[c]) / step;
    points.push(point.slice());
    outs.push(n.slice());
  }
  return { points, outs };
}

/**
 * Draws a strand as a ribbon, or as a tuft: a sheet as broad at its tip as at its middle, which the hide's material cuts into hairs.
 * @param {import('../builder/builder.js').GB} builder
 * @param {{ points: number[][], outs: number[][] }} strand
 * @param {object} o
 * @param {number} o.half Half its width where it is widest.
 * @param {(t: number) => number[]} o.colour Its colour along it, t from 0 at its root to 1 at its tip.
 * @param {(t: number) => number[]} o.bind What it follows there: [bone, share, bone, share, bone, share], the shares adding up to 1.
 * @param {number} [o.soft=0] How far it takes the light as the coat round it does, 0 to 1, and not as a ribbon of its own.
 * @param {(side: number, t: number) => number} [o.tuft] Given, it is drawn as a tuft, and this is the tag of its corner at t along it, on its side 0 or 1.
 * @param {number} [o.turn=0] How far its face is turned about its own line, radians, so that strands do not all lie flat.
 */
function drawStrand(builder, { points, outs }, { half, colour, bind, tuft = null, turn = 0, soft = 0 }) {
  const last = points.length - 1,
    rows = points.map((point, i) => {
      const a = points[Math.max(0, i - 1)],
        b = points[Math.min(last, i + 1)],
        n = outs[i],
        t = i / last;
      let tx = b[0] - a[0],
        ty = b[1] - a[1],
        tz = b[2] - a[2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl;
      ty /= tl;
      tz /= tl;
      // across the strand and square to it, in the skin; then the ribbon's own face, turned a little about the strand
      let sx = ty * n[2] - tz * n[1],
        sy = tz * n[0] - tx * n[2],
        sz = tx * n[1] - ty * n[0];
      const sl = Math.hypot(sx, sy, sz) || 1;
      sx /= sl;
      sy /= sl;
      sz /= sl;
      const fx = sy * tz - sz * ty,
        fy = sz * tx - sx * tz,
        fz = sx * ty - sy * tx,
        flip = fx * n[0] + fy * n[1] + fz * n[2] < 0 ? -1 : 1,
        c = Math.cos(turn),
        s = Math.sin(turn) * flip,
        side = [sx * c + fx * s, sy * c + fy * s, sz * c + fz * s],
        own = 1 - soft,
        face = [
          (fx * c * flip - sx * Math.sin(turn)) * own + n[0] * soft,
          (fy * c * flip - sy * Math.sin(turn)) * own + n[1] * soft,
          (fz * c * flip - sz * Math.sin(turn)) * own + n[2] * soft,
        ],
        wide = tuft ? half * (0.7 + 0.3 * Math.min(1, 2 * t)) : half * Math.min(1, 0.55 + 1.8 * t) * Math.max(0, 1 - t ** 2.2); // thin at the root, fullest a quarter down, out to a point
      return { p: point, t, side, face, wide, col: colour(t), bones: bind(t) };
    }),
    put = (row, k) => {
      const [bone, weight, otherBone, , thirdBone, thirdWeight] = row.bones,
        nx = row.face[0] + row.side[0] * ROUND * k,
        ny = row.face[1] + row.side[1] * ROUND * k,
        nz = row.face[2] + row.side[2] * ROUND * k,
        l = Math.hypot(nx, ny, nz) || 1;
      if (tuft) builder.tv = tuft(k < 0 ? 0 : 1, row.t);
      builder.raw(
        row.p[0] + row.side[0] * row.wide * k,
        row.p[1] + row.side[1] * row.wide * k,
        row.p[2] + row.side[2] * row.wide * k,
        nx / l,
        ny / l,
        nz / l,
        clamp(row.col[0], 0, 1),
        clamp(row.col[1], 0, 1),
        clamp(row.col[2], 0, 1),
        bone,
        otherBone,
        weight,
      );
      if (thirdWeight > 0) builder.third(thirdBone, thirdWeight);
    };
  for (let i = 0; i < last; i++) {
    const a = rows[i],
      b = rows[i + 1];
    put(a, -1);
    put(a, 1);
    const pointed = i + 1 === last && !tuft;
    put(b, pointed ? 0 : 1);
    if (pointed) continue;
    put(a, -1);
    put(b, 1);
    put(b, -1);
  }
}

export { drawStrand, fallStrand, wayOut };
