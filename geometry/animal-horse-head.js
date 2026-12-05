import { sstep } from '../math/scalar.js';
import { createCentripetalProfile } from '../math/curve.js';

// ════════════════════════════════════════════════════════════════════════
//  A horse's head as a shape, in withers heights times k (z from the poll forward to the muzzle, y up the face, x to the side):
//  the stations its skin is lofted through (animal-horse-body.js) and points on that skin, so that what lies on the face, the bridle's
//  straps (animal-horse-bridle.js), lies on it and does not stand off it. Plain arithmetic, for a pool's workers.
// ════════════════════════════════════════════════════════════════════════

const NOSTRIL_SPAN = 8;

/**
 * Stations of a head of size k, from the broad jowl to the lips, in the loft's station format.
 * Close heads spend one more span on the curved wing of the nostril.
 */
function headStations(k, close = false) {
  const stations = [
    [0.002 * k, -0.028 * k, 0, 0, 0, 0],
    [0, -0.005 * k, 0.049 * k, 0.045 * k, 0.052 * k, 0],
    [-0.006 * k, 0.049 * k, 0.072 * k, 0.054 * k, 0.109 * k, 0, 2.5],
    [-0.012 * k, 0.115 * k, 0.076 * k, 0.062 * k, 0.106 * k, 0, 2.7],
    [-0.014 * k, 0.18 * k, 0.059 * k, 0.051 * k, 0.072 * k, 0.4, 2.55],
    [-0.016 * k, 0.251 * k, 0.045 * k, 0.044 * k, 0.046 * k, 0.5, 2.45],
    [-0.016 * k, 0.312 * k, 0.041 * k, 0.04 * k, 0.039 * k, 0.5, 2.35],
    [-0.015 * k, 0.339 * k, 0.046 * k, 0.041 * k, 0.043 * k, 0.5, 2.35],
    [-0.014 * k, 0.36 * k, 0.051 * k, 0.041 * k, 0.047 * k, 0.5, 2.35],
    [-0.014 * k, 0.376 * k, 0.052 * k, 0.038 * k, 0.045 * k, 0.5, 2.3],
    [-0.014 * k, 0.39 * k, 0.044 * k, 0.03 * k, 0.038 * k, 0.5],
    [-0.015 * k, 0.399 * k, 0.03 * k, 0.023 * k, 0.029 * k, 0.5],
    [-0.016 * k, 0.404 * k, 0, 0, 0, 0.5],
  ];
  if (close) {
    const sample = createCentripetalProfile(stations);
    const before = stations[NOSTRIL_SPAN],
      after = stations[NOSTRIL_SPAN + 1];
    const middle = before.map((value, i) => (i < 5 ? sample(NOSTRIL_SPAN, i, 0.5) : (value + after[i]) / 2));
    stations.splice(NOSTRIL_SPAN + 1, 0, middle);
  }
  return stations;
}

/** Map close loft rings back to the original material coordinates used for the shape and colour of a nostril. */
function closeHeadLength(length) {
  const span = length * 13;
  if (span <= NOSTRIL_SPAN) return span / 12;
  return (span <= NOSTRIL_SPAN + 2 ? NOSTRIL_SPAN + (span - NOSTRIL_SPAN) * 0.5 : span - 1) / 12;
}

/**
 * Samples the right cheek of the close head's loft along x. The eyelids meet these triangles at their outer edge,
 * where the continuous head profile can lie on either side of the tessellated cheek.
 */
function closeCheekAt(points, rings, around, y, z, margin) {
  const stride = around * 3;
  let side = -Infinity;
  const sample = (a, b, c) => {
    const uy = points[b + 1] - points[a + 1],
      uz = points[b + 2] - points[a + 2],
      vy = points[c + 1] - points[a + 1],
      vz = points[c + 2] - points[a + 2],
      dy = y - points[a + 1],
      dz = z - points[a + 2],
      area = uy * vz - uz * vy;
    if (Math.abs(area) < 1e-10) return;
    const u = (dy * vz - dz * vy) / area,
      v = (uy * dz - uz * dy) / area;
    if (u >= 0 && v >= 0 && u + v <= 1) side = Math.max(side, points[a] * (1 - u - v) + points[b] * u + points[c] * v);
  };
  for (let row = 0; row < rings - 1; row++) {
    const start = row * stride,
      next = start + stride;
    if (z < points[start + 2] - margin || z > points[next + 2] + margin) continue;
    for (let j = 0; j < around; j++) {
      const here = j * 3,
        across = ((j + 1) % around) * 3;
      // The loft divides the quad from this corner to the next angle of the next ring.
      sample(start + here, next + here, next + across);
      sample(start + here, next + across, start + across);
    }
  }
  return side;
}

// Centre of the right orbit in the skull frame (side, up, forward), and rise of its eyelids along the sloping face bone.
const EYE = [0.074, 0.013, 0.12],
  EYE_SLOPE = 0.64,
  // the mouth's line: its height at the corner and at the front, the corner's place forward; the chin's height and place
  MOUTH = [-0.034, -0.026, 0.3, -0.052, 0.352];

// How far the skin at (x, y, z) is pushed out to the side by the bone under it: the brow over the eye, the eye's socket under it,
// the round plate of the jaw. The head's own warp adds the nostrils and the lips, which nothing lies on.
function boneUnder(x, y, z, k, close = false) {
  const side = Math.abs(x) / k,
    height = y / k,
    forward = z / k,
    eyeZ = forward - EYE[2],
    // The eyelids sit obliquely across the sloping skull. The orbital rim follows that same line.
    eyeY = height - EYE[1] - EYE_SLOPE * eyeZ,
    socket = close ? sstep(1.25, 0.88, Math.hypot(eyeZ / 0.033, eyeY / 0.018)) : sstep(1.48, 0.76, Math.hypot(eyeZ / 0.031, eyeY / 0.021)),
    brow = sstep(1, 0.16, Math.hypot(eyeZ / 0.035, (eyeY - 0.025) / 0.023)),
    hollow = sstep(1, 0.15, Math.hypot((forward - 0.084) / 0.031, (height - 0.023) / 0.021)),
    cheek = sstep(1, 0.28, Math.hypot((forward - 0.078) / 0.074, (height + 0.054) / 0.05));
  // The orbital opening lies on one oblique plane across the cheek. Let the brow rise above its rim.
  const plate = (close ? 0.0615 : 0.075) - 0.19 * eyeZ - 0.09 * (height - EYE[1]),
    relief = 0.008 * brow - 0.007 * hollow + 0.012 * cheek;
  return k * sstep(0.024, 0.052, side) * (relief * (1 - socket) + socket * (plate - side));
}

const DA = 0.02, // radians, and head lengths along it: the steps over which the skin's slope is found
  DZ = 0.004,
  FIND = 24; // halvings that find where along the stations a z lies

// Points on the skin of a head of size k, as the tube lofts it through the stations. at(z, a, out): the point at z whose section
// angle is a (0 the right side, a quarter turn the top), lifted `out` off the skin along its outward normal, as
// [x, y, z, nx, ny, nz]. side(z, y, s, out): the same for the point at height y on the side s (1 right, -1 left).
function headSkin(k, close = false) {
  const S = headStations(k, close),
    n = S.length,
    station = createCentripetalProfile(S),
    // the section at a place along the stations, u (from 0 to n - 1): as tube() makes its rings
    section = u => {
      const i = Math.min(n - 2, Math.floor(u)),
        t = u - i,
        ty0 = station(i, 0, t + 0.02) - station(i, 0, t - 0.02),
        tz0 = station(i, 1, t + 0.02) - station(i, 1, t - 0.02),
        l = Math.hypot(ty0, tz0) || 1;
      return {
        y: station(i, 0, t),
        z: station(i, 1, t),
        ty: ty0 / l,
        tz: tz0 / l,
        w: Math.max(0, station(i, 2, t)),
        u: Math.max(0, station(i, 3, t)),
        d: Math.max(0, station(i, 4, t)),
        e: 2 / ((S[i][6] ?? 2) + ((S[i + 1][6] ?? 2) - (S[i][6] ?? 2)) * t),
      };
    },
    // where along the stations the middle of the section lies at z
    along = z => {
      let lo = 0,
        hi = n - 1;
      for (let i = 0; i < FIND; i++) {
        const mid = (lo + hi) / 2;
        const span = Math.min(n - 2, Math.floor(mid));
        if (station(span, 1, mid - span) < z) lo = mid;
        else hi = mid;
      }
      return (lo + hi) / 2;
    },
    bare = (z, a) => {
      const s = section(along(z)),
        c = Math.cos(a),
        sn = Math.sin(a),
        sy = Math.sign(sn) * Math.abs(sn) ** s.e * (sn > 0 ? s.u : s.d),
        x = Math.sign(c) * Math.abs(c) ** s.e * s.w,
        y = s.y + s.tz * sy,
        zz = s.z - s.ty * sy;
      return [x + Math.sign(c) * boneUnder(x, y, zz, k, close), y, zz, s.y];
    },
    at = (z, a, out = 0) => {
      const P = bare(z, a),
        A0 = bare(z, a - DA),
        A1 = bare(z, a + DA),
        Z0 = bare(z - DZ * k, a),
        Z1 = bare(z + DZ * k, a),
        ux = A1[0] - A0[0],
        uy = A1[1] - A0[1],
        uz = A1[2] - A0[2],
        vx = Z1[0] - Z0[0],
        vy = Z1[1] - Z0[1],
        vz = Z1[2] - Z0[2];
      let nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1,
        outward = nx * P[0] + ny * (P[1] - P[3]) < 0 ? -1 / l : 1 / l; // away from the section's middle
      nx *= outward;
      ny *= outward;
      nz *= outward;
      return [P[0] + nx * out, P[1] + ny * out, P[2] + nz * out, nx, ny, nz];
    },
    // the angle on the right side of the section at z whose height is y
    angleOf = (z, y) => {
      const sec = section(along(z)),
        h = y - sec.y,
        reach = Math.min(1, Math.abs(h) / Math.max(1e-6, h > 0 ? sec.u : sec.d)) ** (1 / sec.e); // |sin| of the angle
      return Math.sign(h) * Math.asin(reach);
    },
    side = (z, y, s, out = 0) => {
      const a = angleOf(z, y);
      return at(z, s > 0 ? a : Math.PI - a, out);
    };
  return { angleOf, at, side };
}

export { EYE, EYE_SLOPE, MOUTH, boneUnder, closeCheekAt, closeHeadLength, headSkin, headStations };
