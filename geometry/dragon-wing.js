/**
 * One wing of a dragon (`dragon-body.js` builds the rest): an arm of three bones and its long jointed fingers, and between them
 * skin that bellies up under the air, with a scalloped trailing edge hemmed thicker. Plain arithmetic into a builder, so a
 * worker can build it.
 * @module
 */
import { Vector3 } from 'three';
import { dim } from '../math/color.js';
import { lerp, sstep } from '../math/scalar.js';
import { GB } from './builder.js';
import { TRS, defaultUnitShapes, stick } from './primitives.js';

const U = defaultUnitShapes(),
  // the wing's bones: 0 the shoulder (the upper arm), 1 the elbow (the forearm), 2 the wrist (the hand), then a finger each
  FINGER_BONE = 3,
  _v = new Vector3(),
  _v2 = new Vector3(), // scratch values of this module
  _pt = [0, 0, 0],
  _pa = [0, 0, 0],
  _pb = [0, 0, 0];

/**
 * A point `u` of the way out along finger `i` of a wing's frame, bowed down between the wrist and its tip, into `out`.
 * @param {number} i
 * @param {number} u - 0 at the wrist, 1 at the finger's tip.
 * @param {number[3]} out
 * @param {{ tips: number[][], wrist: number[], droop: number }} wing - The wing's frame (`DRAGON`'s).
 * @returns {number[3]} `out`
 */
function fingerAt(i, u, out, wing) {
  const t = wing.tips[i],
    W = wing.wrist;
  out[0] = lerp(W[0], t[0], u);
  out[1] = lerp(W[1], t[1], u) - wing.droop * Math.sin(Math.PI * u);
  out[2] = lerp(W[2], t[2], u);
  return out;
}

/**
 * The upper arm, then the forearm, as a share `s` of the way from the shoulder's skin to the wrist, into `out`.
 * @param {number} s - 0 at the shoulder's skin, 1 at the wrist.
 * @param {number[3]} out
 * @param {{ flank: number[], elbow: number[], wrist: number[] }} wing
 * @returns {number[3]} `out`
 */
function armAt(s, out, wing) {
  const from = s < 0.5 ? wing.flank : wing.elbow,
    to = s < 0.5 ? wing.elbow : wing.wrist,
    f = s < 0.5 ? s * 2 : s * 2 - 1;
  for (let j = 0; j < 3; j++) out[j] = lerp(from[j], to[j], f);
  return out;
}

/**
 * A sheet of skin on the right side of a wing: `rows` by `cols` points placed by `at(r, c, out)`, each carried by the bones
 * `bones(r, c)` gives ([first, second, share of the first]) and shaded by `shade(r, c)`, mirrored to the wing's side by `side`
 * (-1 the left wing). Written once each and joined into triangles by number, with normals from the sheet's own curve, facing up,
 * and every triangle wound to face the way its normals do.
 * @param {import('./builder.js').GB} w
 * @param {1 | -1} side
 * @param {number} rows
 * @param {number} cols
 * @param {Function} at
 * @param {Function} bones
 * @param {Function} shade
 * @param {number[]} col - Linear RGB.
 * @returns {number[][]} The sheet's points, by row then column, as they stand (their x mirrored).
 */
function skin(w, side, rows, cols, at, bones, shade, col) {
  const first = w.count / 3,
    P = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      at(r, c, _pt);
      P.push([_pt[0] * side, _pt[1], _pt[2]]);
    }
  const point = (r, c) => P[Math.min(rows - 1, Math.max(0, r)) * cols + Math.min(cols - 1, Math.max(0, c))];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const p = point(r, c),
        r0 = point(r - 1, c),
        r1 = point(r + 1, c),
        c0 = point(r, c - 1),
        c1 = point(r, c + 1);
      _v.set(r1[0] - r0[0], r1[1] - r0[1], r1[2] - r0[2]).cross(_v2.set(c1[0] - c0[0], c1[1] - c0[1], c1[2] - c0[2]));
      _v.normalize();
      if (_v.y < 0) _v.negate();
      const [b1, b2, wt] = bones(r, c),
        k = shade(r, c);
      w.raw(p[0], p[1], p[2], _v.x, _v.y, _v.z, col[0] * k, col[1] * k, col[2] * k, b1, b2, wt);
    }
  const corners = [],
    up = (i, j, l) => {
      const a = P[i],
        b = P[j],
        c = P[l];
      return (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0; // wound to face up, as the normals do
    },
    tri = (i, j, l) => (up(i, j, l) ? corners.push(i, j, l) : corners.push(i, l, j));
  for (let r = 0; r < rows - 1; r++)
    for (let c = 0; c < cols - 1; c++) {
      const i = r * cols + c;
      tri(i, i + cols, i + cols + 1);
      tri(i, i + cols + 1, i + 1);
    }
  w.triangles(first, corners);
  return P;
}

/**
 * A seam along `points` (a hem of thicker skin on the trailing edge), each length on the bone `boneOf(k)` names.
 * @param {import('./builder.js').GB} w
 * @param {number[][]} points
 * @param {number} r - Its radius, in metres.
 * @param {number[]} col - Linear RGB.
 * @param {Function} boneOf
 */
function hem(w, points, r, col, boneOf) {
  for (let k = 0; k < points.length - 1; k++) {
    w.bone = boneOf(k);
    stick(w, points[k], points[k + 1], r, col);
  }
}

/**
 * The arrays of one wing of a dragon: an arm of three bones and its long jointed fingers, and between them skin that bellies
 * up under the air, with a scalloped trailing edge hemmed thicker, paler where it is stretched thin between the bones; the
 * skin between the last finger and the flank, and a narrow web before the arm. Skinned: every vertex carries the bone it
 * follows.
 * @param {1 | -1} side - 1 the right wing, -1 the left.
 * @param {number[]} hide - The dragon's colour, linear RGB.
 * @param {number[]} accent - Its second colour (the bones of its wing and the hem), linear RGB.
 * @param {typeof import('./dragon-form.js').DRAGON.wings} wing - The wing's frame.
 * @returns {ReturnType<import('./builder.js').GB['parts']>} Its parts: positions, normals, colours and skin weights.
 */
export function dragonWingParts(side, hide, accent, wing) {
  const w = new GB(),
    S = p => [p[0] * side, p[1], p[2]],
    membrane = dim(accent, 0.8),
    edge = dim(accent, 0.62),
    { along: R, across: V } = wing.membrane,
    tips = wing.tips,
    last = tips.length - 1; // the last finger, whose skin reaches the flank
  w.sk = [];
  w.sk2 = [];
  w.skw = [];
  // the skin between each two fingers, fanned from the wrist
  for (let i = 0; i < last; i++) {
    const width = Math.hypot(tips[i][0] - tips[i + 1][0], tips[i][2] - tips[i + 1][2]);
    const P = skin(
      w,
      side,
      R + 1,
      V + 1,
      (r, cc, out) => {
        const v = cc / V,
          u = (r / R) * (1 - wing.scallop * Math.sin(Math.PI * v) * (r / R));
        fingerAt(i, u, _pa, wing);
        fingerAt(i + 1, u, _pb, wing);
        for (let j = 0; j < 3; j++) out[j] = lerp(_pa[j], _pb[j], v);
        out[1] += wing.billow * width * u * Math.sin(Math.PI * v) * (1 - 0.45 * u);
        return out;
      },
      (r, cc) => [FINGER_BONE + i, FINGER_BONE + i + 1, 1 - cc / V],
      (r, cc) => 0.82 + 0.32 * Math.sin((Math.PI * cc) / V) * (0.35 + 0.65 * (r / R)),
      membrane,
    );
    hem(w, P.slice(R * (V + 1)), 0.075, edge, k => FINGER_BONE + i + (k < V / 2 ? 0 : 1));
  }
  // the skin between the last finger and the flank: from the arm (its leading side) to the trailing edge
  const cols = 11,
    rows = 6;
  const P = skin(
    w,
    side,
    rows,
    cols,
    (r, cc, out) => {
      const sx = cc / (cols - 1),
        t = r / (rows - 1);
      armAt(sx, _pa, wing);
      for (let j = 0; j < 3; j++) _pb[j] = lerp(wing.hip[j], tips[last][j], sx);
      for (let j = 0; j < 3; j++) _pb[j] += (_pa[j] - _pb[j]) * wing.scallop * 0.8 * Math.sin(Math.PI * sx);
      if (sx === 1) fingerAt(last, t, out, wing);
      else for (let j = 0; j < 3; j++) out[j] = lerp(_pa[j], _pb[j], t);
      out[1] += wing.billow * Math.hypot(_pa[0] - _pb[0], _pa[2] - _pb[2]) * Math.sin(Math.PI * t) * Math.sin(Math.PI * sx) * 0.8;
      return out;
    },
    (r, cc) => {
      const sx = cc / (cols - 1),
        t = r / (rows - 1);
      return sx <= 0.5 ? [0, 1, 1 - sstep(0.25, 0.5, sx) * t * 0.5] : [1, FINGER_BONE + last, 1 - sstep(0.5, 1, sx) * Math.min(1, t * 3)];
    },
    (r, cc) => 0.8 + 0.28 * Math.sin((Math.PI * r) / (rows - 1)) * Math.sin((Math.PI * cc) / (cols - 1)),
    membrane,
  );
  hem(w, P.slice((rows - 1) * cols), 0.08, edge, k => (k < cols / 2 ? 0 : FINGER_BONE + last));
  // the narrow web before the arm, from the neck's root to the wrist
  skin(
    w,
    side,
    3,
    cols,
    (r, cc, out) => {
      const sx = cc / (cols - 1);
      armAt(sx, _pa, wing);
      for (let j = 0; j < 3; j++) _pb[j] = lerp(wing.front[j], wing.wrist[j], sx);
      _pb[2] += 0.35 * Math.sin(Math.PI * sx);
      for (let j = 0; j < 3; j++) out[j] = lerp(_pa[j], _pb[j], r / 2);
      return out;
    },
    (r, cc) => {
      const sx = cc / (cols - 1);
      return sx <= 0.5 ? [0, 1, 1 - sstep(0.3, 0.5, sx)] : [1, 2, 1];
    },
    () => 0.78,
    membrane,
  );
  // the bones: the arm, thick at the shoulder; the elbow and the wrist as knuckles; a hooked thumb; the fingers, of three joints
  const el = S(wing.elbow),
    wr = S(wing.wrist);
  w.bone = 0;
  stick(w, S([0, 0, 1.0]), el, 0.6, hide);
  w.add(U.sph, hide, TRS(el[0], el[1], el[2], 0.42, 0.42, 0.42));
  w.bone = 1;
  stick(w, el, wr, 0.42, hide, U.taper);
  w.add(U.sph, hide, TRS(wr[0], wr[1], wr[2], 0.34, 0.34, 0.34));
  w.bone = 2;
  stick(w, wr, S([wing.wrist[0] + 0.25, wing.wrist[1] + 0.25, wing.wrist[2] + 0.55]), 0.18, accent, U.taper);
  stick(
    w,
    S([wing.wrist[0] + 0.25, wing.wrist[1] + 0.25, wing.wrist[2] + 0.55]),
    S([wing.wrist[0] + 0.3, wing.wrist[1] + 0.05, wing.wrist[2] + 0.85]),
    0.12,
    accent,
    U.cone6,
  );
  const joints = [0, 0.42, 0.74, 1];
  for (let i = 0; i < tips.length; i++) {
    w.bone = FINGER_BONE + i;
    for (let k = 0; k < 3; k++) {
      const p = S(fingerAt(i, joints[k], [0, 0, 0], wing)),
        q = S(fingerAt(i, joints[k + 1], [0, 0, 0], wing)),
        r = 0.3 * (1 - 0.28 * k) * (i === 0 ? 1.15 : 1);
      stick(w, p, q, r, hide, U.taper);
      if (k > 0) w.add(U.sph, hide, TRS(p[0], p[1], p[2], r * 0.42, r * 0.42, r * 0.42));
    }
  }
  w.bone = 0;
  return w.parts();
}
