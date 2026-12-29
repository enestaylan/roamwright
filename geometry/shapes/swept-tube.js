/**
 * Tubes along a curved path: a trunk, a tentacle, a pipe, a rope.
 *
 * ```js
 * const points = [[0, 0, 0], [0.2, 0.6, 0], [0.7, 1, 0.2], [1.4, 1.1, 0.6]];
 * sweepTube(into, points, { sides: 10, radius: along => 0.12 * (1 - 0.6 * along), color: [0.28, 0.2, 0.13] });
 * ```
 *
 * @level matter
 * @need a bent pipe, a rope, a branch or a tentacle along a curve
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { uniformSpline } from '../../math/plane/curve.js';
import { crossInto, unitInPlace } from '../../math/numbers/vectors.js';

// A rounded end's rings, from its tip: how far out along the path (in radii) and how wide.
const ROUND = [
    [1, 0],
    [0.94, 0.37],
    [0.62, 0.8],
  ],
  // scratch of the splined tube: the rings' points and normals as they are swept, the frame carried along the path, and a
  // vertex's bones
  _ring = [],
  _normal = [],
  _middle = [0, 0, 0],
  _way = [0, 0, 1],
  _side = [1, 0, 0],
  _up = [0, 1, 0],
  _bones = [0, 0, 1];

// The smooth, skinned tube (`sweepTube` with `spline`): its path joined by a spline through the points, `rings` rings to a span,
// closed at either end with a rounded cap where `caps` says, its section as wide across `up` as it is deep (times `flat`), and
// every vertex on the bones `bones` gives it (or the one `bone`).
function splinedTube(
  builder,
  points,
  sides,
  color,
  { radii, rings: sub = 3, caps = [1, 1], flat = 1, up, tint, color2, mix, bones, bone },
) {
  const n = points.length,
    spans = (n - 1) * sub,
    first = caps[0] ? ROUND.length : 0,
    ringCount = spans + 1 + first + (caps[1] ? ROUND.length : 0),
    places = _ring,
    normals = _normal,
    us = [];
  const at = (k, i, t) =>
      uniformSpline(points[Math.max(0, i - 1)][k], points[i][k], points[Math.min(n - 1, i + 1)][k], points[Math.min(n - 1, i + 2)][k], t),
    wide = (i, t) =>
      Math.max(0, uniformSpline(radii[Math.max(0, i - 1)], radii[i], radii[Math.min(n - 1, i + 1)], radii[Math.min(n - 1, i + 2)], t));
  // the frame carried along the path: `up` is kept as near the given one as the path allows, so the section does not spin
  const upright = points[0][0] === points[1][0] && points[0][2] === points[1][2], // a path that sets out straight up has no side to `y`
    hint = up || (upright ? [0, 0, 1] : [0, 1, 0]);
  _up[0] = hint[0];
  _up[1] = hint[1];
  _up[2] = hint[2];
  for (let ring = 0; ring < ringCount; ring++) {
    // which point of the path this ring stands at, how wide it is, and how far out along the path a cap pushes it
    const step = Math.min(spans, Math.max(0, ring - first)),
      i = Math.min(n - 2, (step / sub) | 0),
      t = step / sub - i,
      cap = ring < first ? ROUND[ring] : ring > first + spans ? ROUND[first + spans + ROUND.length - ring] : null,
      radius = wide(i, t) * (cap ? cap[1] : 1),
      push = cap ? (ring < first ? -1 : 1) * cap[0] * wide(i, t) : 0;
    for (let k = 0; k < 3; k++) {
      _middle[k] = at(k, i, t);
      _way[k] = at(k, i, Math.min(1, t + 0.05)) - at(k, i, Math.max(0, t - 0.05));
    }
    unitInPlace(_way);
    unitInPlace(crossInto(_up, _way, _side));
    unitInPlace(crossInto(_way, _side, _up));
    us[ring] = step / spans;
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * TAU,
        c = Math.cos(a),
        sn = Math.sin(a),
        q = (ring * sides + j) * 3;
      for (let k = 0; k < 3; k++) {
        places[q + k] = _middle[k] + _way[k] * push + (_side[k] * c * flat + _up[k] * sn) * radius;
        normals[q + k] = cap
          ? _side[k] * c * cap[1] + _up[k] * sn * cap[1] + _way[k] * Math.sign(push) * cap[0]
          : _side[k] * c + _up[k] * sn * flat;
      }
    }
  }
  const put = (ring, j) => {
    const start = (ring * sides + (j % sides)) * 3,
      u = us[ring],
      a = ((j % sides) / sides) * TAU,
      k = tint ? tint(u, a) : 1,
      mixed = color2 ? mix(u, a) : 0,
      l = Math.hypot(normals[start], normals[start + 1], normals[start + 2]) || 1;
    if (bones) bones(u, _bones);
    else _bones[0] = _bones[1] = bone ?? builder.bone ?? 0;
    builder.raw(
      places[start],
      places[start + 1],
      places[start + 2],
      normals[start] / l,
      normals[start + 1] / l,
      normals[start + 2] / l,
      (color[0] + (mixed ? (color2[0] - color[0]) * mixed : 0)) * k,
      (color[1] + (mixed ? (color2[1] - color[1]) * mixed : 0)) * k,
      (color[2] + (mixed ? (color2[2] - color[2]) * mixed : 0)) * k,
      _bones[0],
      _bones[1],
      bones ? _bones[2] : 1,
    );
  };
  for (let r = 0; r < ringCount - 1; r++)
    for (let j = 0; j < sides; j++) {
      put(r, j);
      put(r + 1, j + 1);
      put(r + 1, j);
      put(r, j);
      put(r, j + 1);
      put(r + 1, j + 1);
    }
}

/**
 * The `spline.bones` option of {@link sweepTube} for a tube swept through a chain of joints: each span between two of its
 * points follows the bone given for it, and for a quarter of a span either side of a joint it is shared half and half with its
 * neighbour's bone, so a bend at the joint does not crease the skin.
 * @param {number[]} spanBones - One bone index for each span (one fewer than the tube's points).
 * @returns {(fraction: number, out: number[]) => void} Fills `out` with `[first bone, second bone, share of the first]`.
 */
export function chainBones(spanBones) {
  const spans = spanBones.length;
  return (fraction, out) => {
    const s = Math.min(spans - 1e-6, fraction * spans),
      i = Math.floor(s),
      t = s - i;
    out[0] = spanBones[i];
    out[1] = spanBones[t < 0.5 ? Math.max(0, i - 1) : Math.min(spans - 1, i + 1)];
    out[2] = t < 0.25 ? 0.5 + t * 2 : t > 0.75 ? 1 - (t - 0.75) * 2 : 1;
  };
}

/**
 * Append an uncapped tube along an ordered, smoothly turning path to a GeometryBuilder.
 * Points and radii are in local metres. Applies the builder's translation, emits radial
 * normals and two unindexed triangles per side per span. Repeated points retain their
 * ring, so the emitted vertex count depends only on point count and sides.
 * With `spline` the tube is instead joined smoothly through its points and skinned (below).
 * @param {import('../builder/builder.js').GB} builder
 * @param {number[][]} points - Ordered [x, y, z] centers.
 * @param {object} options
 * @param {number} options.sides - At least three vertices per ring (eight, for a splined tube, when not given).
 * @param {number | ((fraction: number, index: number) => number)} options.radius - Constant radius or profile sampled by fraction of path length.
 * @param {number[]} options.color - Linear RGB.
 * @param {(fraction: number, index: number) => number} [options.shade] - Optional multiplier sampled once per ring.
 * @param {boolean} [options.clockwise] - Reverse the outward triangle winding while retaining radial normals.
 * @param {(point: number[], radius: number) => number} [options.centerY] - Optional adjusted center height after computing the path frame.
 * @param {object} [options.spline] - A smooth, skinned tube instead of one ring at each point: its centreline splined through the
 *   points, for a limb, a finger, a tail or a horn. Its vertices are weighted to bones, so it goes with `builder.sk` (GB).
 * @param {number[]} options.spline.radii - The tube's radius at each point, in metres (splined between them, never below zero).
 * @param {number} [options.spline.rings=3] - Rings to a span between two points.
 * @param {[number, number]} [options.spline.caps=[1, 1]] - Whether the first and the last end are closed with a rounded cap (1)
 *   or left open (0: hidden in what it grows from).
 * @param {number} [options.spline.flat=1] - How wide the section is across `up` to its depth along it (1: round).
 * @param {number[3]} [options.spline.up=[0, 1, 0]] - The direction the section's depth follows where the path allows (so the
 *   section does not spin). It must not run along the path: a section square to nothing closes on it.
 * @param {(fraction: number, angle: number) => number} [options.spline.tint] - How bright the colour is `fraction` of the way
 *   along, at `angle` round the ring (radians: a quarter turn is the section's `up` side): a rib, a mottle.
 * @param {number[]} [options.spline.color2] - A second colour, linear RGB: a pale belly, a dark back.
 * @param {(fraction: number, angle: number) => number} [options.spline.mix] - How much of `color2` there is at a point (0 to 1).
 * @param {(fraction: number, out: number[]) => void} [options.spline.bones] - Fills `out` with a ring's two bones and the first
 *   one's weight (`[first, second, share of the first]`), `fraction` of the way along.
 * @param {number} [options.spline.bone] - One bone for the whole tube, where `bones` is not given; the builder's own bone when
 *   not given either.
 */
export function sweepTube(builder, points, { sides, radius, color, shade, centerY, clockwise = false, spline } = {}) {
  if (spline) {
    if (points.length < 2) return;
    splinedTube(builder, points, sides ?? 8, color, spline);
    return;
  }
  if (!Number.isInteger(sides) || sides < 3) throw new RangeError('A tube needs at least three sides');
  if (points.length < 2) return;
  const distances = [0];
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1],
      q = points[i];
    distances.push(distances[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]));
  }
  const length = distances[points.length - 1] || 1;
  let nx = 0,
    ny = 0,
    nz = 0;
  let previous = new Float64Array((sides + 1) * 6),
    ring = new Float64Array(previous.length);
  let lastTx = 0,
    lastTy = 1,
    lastTz = 0,
    lastTint = 1;
  function vertex(row, side, tint) {
    const at = side * 6;
    builder.raw(
      row[at],
      row[at + 1],
      row[at + 2],
      row[at + 3],
      row[at + 4],
      row[at + 5],
      color[0] * tint,
      color[1] * tint,
      color[2] * tint,
    );
  }
  for (let i = 0; i < points.length; i++) {
    const before = points[Math.max(0, i - 1)],
      after = points[Math.min(points.length - 1, i + 1)];
    let tx = after[0] - before[0],
      ty = after[1] - before[1],
      tz = after[2] - before[2];
    const tangentLength = Math.hypot(tx, ty, tz);
    if (tangentLength === 0) {
      tx = lastTx;
      ty = lastTy;
      tz = lastTz;
    } else {
      tx /= tangentLength;
      ty /= tangentLength;
      tz /= tangentLength;
    }
    // Project the previous normal into the new ring's plane to avoid twisting.
    if (i === 0) [nx, ny, nz] = Math.abs(ty) < 0.9 ? [-tz, 0, tx] : [1, 0, 0];
    const dot = nx * tx + ny * ty + nz * tz;
    nx -= dot * tx;
    ny -= dot * ty;
    nz -= dot * tz;
    let normalLength = Math.hypot(nx, ny, nz);
    if (normalLength < 1e-12) {
      [nx, ny, nz] = Math.abs(ty) < 0.9 ? [-tz, 0, tx] : [0, tz, -ty];
      normalLength = Math.hypot(nx, ny, nz);
    }
    nx /= normalLength;
    ny /= normalLength;
    nz /= normalLength;
    const bx = ty * nz - tz * ny,
      by = tz * nx - tx * nz,
      bz = tx * ny - ty * nx;
    const fraction = distances[i] / length,
      point = points[i];
    const ringRadius = typeof radius === 'function' ? radius(fraction, i) : radius;
    const tint = shade ? shade(fraction, i) : 1;
    const y = centerY ? centerY(point, ringRadius) : point[1];
    for (let j = 0; j <= sides; j++) {
      const angle = (j / sides) * TAU,
        cos = Math.cos(angle),
        sin = Math.sin(angle);
      const ex = nx * cos + bx * sin,
        ey = ny * cos + by * sin,
        ez = nz * cos + bz * sin;
      const at = j * 6;
      ring[at] = point[0] + ex * ringRadius + builder.ox;
      ring[at + 1] = y + ey * ringRadius + builder.oy;
      ring[at + 2] = point[2] + ez * ringRadius + builder.oz;
      ring[at + 3] = ex;
      ring[at + 4] = ey;
      ring[at + 5] = ez;
    }
    if (i > 0) {
      for (let face = 0; face < sides; face++) {
        const j = clockwise ? face : sides - face;
        const next = clockwise ? j + 1 : j - 1;
        vertex(previous, j, lastTint);
        vertex(ring, j, tint);
        vertex(ring, next, tint);
        vertex(previous, j, lastTint);
        vertex(ring, next, tint);
        vertex(previous, next, lastTint);
      }
    }
    const swap = previous;
    previous = ring;
    ring = swap;
    lastTx = tx;
    lastTy = ty;
    lastTz = tz;
    lastTint = tint;
  }
}
