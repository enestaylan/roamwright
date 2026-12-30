/**
 * The skin of a beast (a dog, a horse): tubes lofted along a path in the body's upright plane, each ring with its own width, rise and
 * fall, so a ribcage, a tucked belly, a thigh or a muzzle is a list of stations; and the locks of a coat. Everything goes into a GB as
 * weighted vertices (GB.raw): x is the beast's side, y up, z its nose.
 *
 * ```js
 * const builder = new GB();
 * facet(builder, [0, 0, 0, 0, 1, 0, 1, 1, 1], [0, 0, 1, 0, 1, 0, 1, 1, 1], [1, 0, 1, 0, 1, 0, 1, 1, 1], [1, 0, 0, 0, 1, 0, 1, 1, 1], 0);
 * ```
 *
 * @level matter
 * @need a leg, a neck or a trunk of a beast as a tube with muscles in it
 * @module
 */

import { createCentripetalProfile } from '../../math/plane/curve.js';
import { hashNumber } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';

/**
 * The tag of an eye's surface, wet and glossy, so that it catches the light (a figure's material reads its tags). The arrays beside
 * it are this module's own, written over for each ring and vertex.
 */
const _p = [], // ring points of the tube being built
  _n = [], // and their normals
  _c = [], // the centre and tangent of each ring: y, z, ty, tz, radius
  _x = [], // and each ring's place to the side
  _col = [0, 0, 0, 0], // a vertex's colour and tag, as a coat function fills it
  _fur = [0, 0, 0, 1, 0, -1], // a lock as a fur function fills it: length, lift, width, how many at the point, the tips' shade, the tips' bone
  _bw = [0, 0, 1], // a vertex's two bones and the first one's weight, as a bind function fills it
  EYE_TAG = 2;

// A lock of the coat: two crossed blades rooted at p, lying along d (a unit vector), shaded as the skin they grow from.
// The roots follow the skin's bones; the tips may follow another (tip: a bone), which is how hackles and a mane rise.
function lock(builder, at, along, n, len, wide, root, end, bone, otherBone, weight, tip = -1) {
  const ax = along[1] * n[2] - along[2] * n[1],
    ay = along[2] * n[0] - along[0] * n[2],
    az = along[0] * n[1] - along[1] * n[0],
    length = Math.hypot(ax, ay, az) || 1,
    half = wide / 2,
    tx = at[0] + along[0] * len,
    ty = at[1] + along[1] * len,
    tz = at[2] + along[2] * len,
    tipBone = tip < 0 ? bone : tip,
    otherTipBone = tip < 0 ? otherBone : tip,
    tipWeight = tip < 0 ? weight : 1;
  // one blade lying in the coat, one standing on it
  for (const [sx, sy, sz] of [
    [(ax / length) * half, (ay / length) * half, (az / length) * half],
    [n[0] * half, n[1] * half, n[2] * half],
  ]) {
    builder.raw(at[0] - sx, at[1] - sy, at[2] - sz, n[0], n[1], n[2], root[0], root[1], root[2], bone, otherBone, weight);
    builder.raw(at[0] + sx, at[1] + sy, at[2] + sz, n[0], n[1], n[2], root[0], root[1], root[2], bone, otherBone, weight);
    builder.raw(tx, ty, tz, n[0], n[1], n[2], end[0], end[1], end[2], tipBone, otherTipBone, tipWeight);
  }
}

// The coat's locks, rooted at the grid's points and scattered between them, lying along the path and falling a little.
function tubeFur({ options, rings, bones, seg, angle, points, normals, centres, col, builder }) {
  const lay = options.lay ?? -1,
    droop = options.droop ?? 0.25,
    fur = _fur,
    root = [0, 0, 0],
    lie = [0, 0, 0],
    normal = [0, 0, 0],
    end = [0, 0, 0];
  for (let ring = 1; ring < rings - 1; ring++) {
    const binding = bones(ring);
    for (let j = 0; j < seg; j++) {
      const start = (ring * seg + j) * 3,
        nextAround = (ring * seg + ((j + 1) % seg)) * 3, // the next point round the ring, and the next along the path: locks stand between
        nextAlong = ((ring + 1) * seg + j) * 3,
        a = angle(j),
        v = ring / (rings - 1);
      fur[3] = 1;
      fur[4] = 0;
      fur[5] = -1;
      if (
        options.fur(
          fur,
          points[start],
          points[start + 1],
          points[start + 2],
          normals[start],
          normals[start + 1],
          normals[start + 2],
          a,
          v,
        ) === false ||
        fur[0] <= 0
      )
        continue;
      const lift = fur[1];
      lie[0] = normals[start] * lift;
      lie[1] = centres[ring * 5 + 2] * lay * (1 - lift) + normals[start + 1] * lift - droop * (1 - lift);
      lie[2] = centres[ring * 5 + 3] * lay * (1 - lift) + normals[start + 2] * lift;
      const dl = Math.hypot(lie[0], lie[1], lie[2]) || 1;
      lie[0] /= dl;
      lie[1] /= dl;
      lie[2] /= dl;
      normal[0] = normals[start];
      normal[1] = normals[start + 1];
      normal[2] = normals[start + 2];
      for (let k = 0; k < (fur[3] || 1); k++) {
        const ta = hashNumber(start + k),
          tv = hashNumber(start + k + 0.5);
        for (let i = 0; i < 3; i++)
          root[i] =
            points[start + i] + (points[nextAround + i] - points[start + i]) * ta + (points[nextAlong + i] - points[start + i]) * tv;
        options.coat(col, root[0], root[1], root[2], normal[0], normal[1], normal[2], a, v);
        builder.tv = col[3];
        const shade = fur[4] || 1.1; // tips paler than the roots, or darker where the guard hairs are tipped
        end[0] = col[0] * shade;
        end[1] = col[1] * shade;
        end[2] = col[2] * shade;
        lock(
          builder,
          root,
          lie,
          normal,
          fur[0] * (0.8 + 0.4 * hashNumber(start + k + 0.25)),
          fur[2],
          col,
          end,
          binding[0],
          binding[1],
          binding[2],
          fur[5],
        );
      }
    }
  }
}

// Where the points of the tube's rings stand, and each ring's middle, its way and its breadth.
function tubeGrid({ rings, n, sub, at, stations, x0, side, centres, asides, options, seg, angle, points }) {
  for (let ring = 0; ring < rings; ring++) {
    const i = Math.min(n - 2, (ring / sub) | 0),
      t = ring / sub - i,
      y = at(i, 0, t),
      z = at(i, 1, t),
      halfWidth = Math.max(0, at(i, 2, t)),
      rise = Math.max(0, at(i, 3, t)),
      fall = Math.max(0, at(i, 4, t)),
      level = Math.min(1, Math.max(0, at(i, 8, t))), // how far this ring lies level instead of across the path
      power = 2 / ((stations[i][6] ?? 2) + ((stations[i + 1][6] ?? 2) - (stations[i][6] ?? 2)) * t),
      centreX = x0 + side * ((stations[i][7] ?? 0) + ((stations[i + 1][7] ?? 0) - (stations[i][7] ?? 0)) * t);
    let ty = at(i, 0, t + 0.02) - at(i, 0, t - 0.02),
      tz = at(i, 1, t + 0.02) - at(i, 1, t - 0.02);
    const tl = Math.hypot(ty, tz) || 1;
    ty /= tl;
    tz /= tl;
    centres[ring * 5] = y;
    centres[ring * 5 + 1] = z;
    centres[ring * 5 + 2] = ty;
    centres[ring * 5 + 3] = tz;
    centres[ring * 5 + 4] = Math.max(halfWidth, rise, fall);
    asides[ring] = centreX;
    // Keep the path tangent for the lie of the coat even when the section stands upright.
    const up = options.upright ? 1 : tz * (1 - level),
      forward = options.upright ? 0 : level - ty * (1 - level);
    for (let j = 0; j < seg; j++) {
      const a = angle(j),
        c = Math.cos(a),
        s = Math.sin(a),
        cx = Math.sign(c) * Math.abs(c) ** power,
        sy = Math.sign(s) * Math.abs(s) ** power * (s > 0 ? rise : fall),
        q = (ring * seg + j) * 3;
      points[q] = centreX + side * cx * halfWidth;
      points[q + 1] = y + up * sy;
      points[q + 2] = z + sy * forward;
      if (options.warp) options.warp(points, q, a, ring / (rings - 1));
    }
  }
}

/**
 * A skin lofted through stations along a path. A station is [y, z, half-width, rise, fall, bone, squareness, lean, level]: the section
 * stands across the path, `rise` on the side that is up when the path runs forward (the front, when it runs down a leg) and `fall` on
 * the other; `bone` is a place along options.chain (1.5: halfway between its second and third bones); squareness 2 is an ellipse, more is
 * boxier; lean moves the station outwards (inwards when negative) from the path's own side. A thigh is better described by its edges
 * at each height than by sections across its bone, so a station may lie `level` (0 to 1): level, the section lies across the body's
 * upright plane at the station's height, `rise` towards the nose and `fall` towards the tail. The stations
 * are joined by a spline, options.sub rings to a span, options.around points to a ring.
 *   options.upright     hold the rings vertical along a forward path, even where its centre rises sharply
 *   options.x, options.side   the path's place to the side, and -1 to mirror the section for a left limb
 *   options.coat(col, x, y, z, nx, ny, nz, a, v)   fills col with the colour and the tag (how smooth) at a point
 *   options.warp(p, q, a, v)   moves the point p[q..q+2] before the normals are found (a socket, a muscle, a toe)
 *   options.smooth(n, q, x, y, z)   blends a grid normal n[q..q+2] across a join between separately moving surfaces
 *   options.bind(bw, x, y, z)   fills bw with a point's own two bones and the first one's weight, instead of the chain's
 * options.fur(out, x, y, z, nx, ny, nz, a, v)   fills out with a lock's length, lift (0 lying to 1 standing) and width, then optionally how
 *                 many locks stand at the point, the shade of their tips, and the bone the tips follow; or returns false
 *   options.lay   which way the coat lies along the path: -1 back towards the first station, 1 on towards the last
 *   options.droop how heavily the locks hang (a mane hangs straight down)
 *   options.arc   [from, to]: only that part of each ring, as an open sheet (angles from the side, a quarter turn is the top)
 *
 * @param {number[][]} stations The stations, as above.
 * @param {import('../builder/builder.js').GB} builder The builder.
 */
function tube(builder, stations, options) {
  const n = stations.length,
    sub = options.sub ?? 3,
    seg = options.around ?? 12,
    rings = (n - 1) * sub + 1,
    side = options.side ?? 1,
    x0 = options.x ?? 0,
    chain = options.chain,
    arc = options.arc,
    angle = j => (arc ? arc[0] + ((arc[1] - arc[0]) * j) / (seg - 1) : (j / seg) * TAU),
    points = _p,
    normals = _n,
    centres = _c,
    asides = _x;
  const at = createCentripetalProfile(stations);
  tubeGrid({ rings, n, sub, at, stations, x0, side, centres, asides, options, seg, angle, points });
  // normals from the neighbours in the grid, oriented consistently outward across the whole tube so concave waists,
  // throats or warps never flip individual vertices inside-out; a ring closed to a point looks along the path.
  let totalOut = 0;
  for (let ring = 0; ring < rings; ring++)
    for (let j = 0; j < seg; j++) {
      const start = (ring * seg + j) * 3,
        A = (ring * seg + (arc ? Math.max(0, j - 1) : (j + seg - 1) % seg)) * 3,
        B = (ring * seg + (arc ? Math.min(seg - 1, j + 1) : (j + 1) % seg)) * 3,
        C = (Math.max(0, ring - 1) * seg + j) * 3,
        D = (Math.min(rings - 1, ring + 1) * seg + j) * 3,
        ax = points[B] - points[A],
        ay = points[B + 1] - points[A + 1],
        az = points[B + 2] - points[A + 2],
        bx = points[D] - points[C],
        by = points[D + 1] - points[C + 1],
        bz = points[D + 2] - points[C + 2],
        nx = ay * bz - az * by,
        ny = az * bx - ax * bz,
        nz = ax * by - ay * bx,
        l = Math.hypot(nx, ny, nz);
      if (l < 1e-9 || centres[ring * 5 + 4] < 1e-5) {
        normals[start] = 0;
        normals[start + 1] = 0;
        normals[start + 2] = 0;
      } else {
        normals[start] = nx / l;
        normals[start + 1] = ny / l;
        normals[start + 2] = nz / l;
        totalOut +=
          normals[start] * (points[start] - asides[ring]) +
          normals[start + 1] * (points[start + 1] - centres[ring * 5]) +
          normals[start + 2] * (points[start + 2] - centres[ring * 5 + 1]);
      }
    }
  const outSign = totalOut < 0 ? -1 : 1;
  for (let r = 0; r < rings; r++)
    for (let j = 0; j < seg; j++) {
      const at = (r * seg + j) * 3;
      if (normals[at] === 0 && normals[at + 1] === 0 && normals[at + 2] === 0) {
        const end = r < rings / 2 ? -1 : 1;
        normals[at] = 0;
        normals[at + 1] = centres[r * 5 + 2] * end;
        normals[at + 2] = centres[r * 5 + 3] * end;
      } else {
        normals[at] *= outSign;
        normals[at + 1] *= outSign;
        normals[at + 2] *= outSign;
      }
      if (options.smooth) options.smooth(normals, at, points[at], points[at + 1], points[at + 2]);
    }
  const col = _col,
    bones = r => {
      const i = Math.min(n - 2, (r / sub) | 0),
        f = stations[i][5] + (stations[i + 1][5] - stations[i][5]) * (r / sub - i),
        k = Math.min(chain.length - 1, f | 0);
      return [chain[k], chain[Math.min(chain.length - 1, k + 1)], 1 - (f - k)];
    },
    put = (row, j, weights) => {
      const start = (row * seg + (j % seg)) * 3,
        a = angle(j % seg);
      options.coat(
        col,
        points[start],
        points[start + 1],
        points[start + 2],
        normals[start],
        normals[start + 1],
        normals[start + 2],
        a,
        row / (rings - 1),
      );
      builder.tv = col[3];
      if (options.bind) options.bind((weights = _bw), points[start], points[start + 1], points[start + 2]);
      builder.raw(
        points[start],
        points[start + 1],
        points[start + 2],
        normals[start],
        normals[start + 1],
        normals[start + 2],
        col[0],
        col[1],
        col[2],
        weights[0],
        weights[1],
        weights[2],
      );
    };
  // the grid's triangles wound to face where the normals face (a mirrored side or a path run backwards turns them), so that a
  // single-sided material shows the outside
  const cols = arc ? seg - 1 : seg,
    turn = facing(points, normals, rings, seg, cols) < 0 ? 1 : 0;
  for (let ring = 0; ring < rings - 1; ring++) {
    const boneHere = bones(ring),
      boneNext = bones(ring + 1),
      shut0 = centres[ring * 5 + 4] < 1e-5,
      shut1 = centres[(ring + 1) * 5 + 4] < 1e-5;
    for (let j = 0; j < cols; j++) {
      if (!shut1) {
        put(ring, j, boneHere);
        put(ring + 1, j + turn, boneNext);
        put(ring + 1, j + 1 - turn, boneNext);
      }
      if (!shut0) {
        put(ring, j, boneHere);
        put(ring + 1 - turn, j + 1, turn ? boneHere : boneNext);
        put(ring + turn, j + 1, turn ? boneNext : boneHere);
      }
    }
  }
  if (!options.fur) return;
  tubeFur({ options, rings, bones, seg, angle, points, normals, centres, col, builder });
}

// Which way a tube's grid is wound against its normals: the sum over its quads of the first triangle's turn along the normal at its
// corner (positive: the triangles (r, j), (r + 1, j), (r + 1, j + 1) face outwards).
function facing(points, normals, rings, seg, cols) {
  let sum = 0;
  for (let r = 0; r < rings - 1; r++)
    for (let j = 0; j < cols; j++) {
      const q = (r * seg + j) * 3,
        b = ((r + 1) * seg + j) * 3,
        c = ((r + 1) * seg + ((j + 1) % seg)) * 3,
        ux = points[b] - points[q],
        uy = points[b + 1] - points[q + 1],
        uz = points[b + 2] - points[q + 2],
        vx = points[c] - points[q],
        vy = points[c + 1] - points[q + 1],
        vz = points[c + 2] - points[q + 2];
      sum += (uy * vz - uz * vy) * normals[q] + (uz * vx - ux * vz) * normals[q + 1] + (ux * vy - uy * vx) * normals[q + 2];
    }
  return sum;
}

/**
 * A quad of four vertices ([x, y, z, nx, ny, nz, r, g, b] each) in order round it, wound to face the way its first vertex's normal
 * points, on bones b1 and b2 (b1's share w).
 *
 * @param {number[]} B The corners after the first; `C` and `D` likewise.
 * @param {number[]} C
 * @param {number[]} D
 * @param {import('../builder/builder.js').GB} gb The builder.
 */
function facet(gb, A, B, C, D, b1, b2 = b1, w = 1) {
  const ux = B[0] - A[0],
    uy = B[1] - A[1],
    uz = B[2] - A[2],
    vx = C[0] - A[0],
    vy = C[1] - A[1],
    vz = C[2] - A[2],
    facing = (uy * vz - uz * vy) * A[3] + (uz * vx - ux * vz) * A[4] + (ux * vy - uy * vx) * A[5] >= 0,
    order = facing ? [A, B, C, A, C, D] : [A, C, B, A, D, C];
  for (const V of order) gb.raw(V[0], V[1], V[2], V[3], V[4], V[5], V[6], V[7], V[8], b1, b2, w);
}

export { EYE_TAG, facet, tube };
