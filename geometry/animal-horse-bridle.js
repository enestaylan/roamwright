import { sstep } from '../math/scalar.js';
import { facet } from './animal-skin.js';
import { MOUTH, headSkin } from './animal-horse-head.js';
import { BONE } from '../motion/quadruped.js';

// ════════════════════════════════════════════════════════════════════════
//  A horse's bridle, laid on the skin of its head (animal-horse-head.js): one strap from the bit's ring up the cheek, over the
//  poll behind the ears and down the other cheek to the other ring; a browband across the forehead in front of the ears; a
//  noseband round the face below the cheekbones; and the bit's two rings at the corners of the mouth, where the reins are buckled.
//  Lengths in head lengths, times the head's size k.
// ════════════════════════════════════════════════════════════════════════
const LEATHER = [0.16, 0.09, 0.05],
  STEEL = [0.34, 0.33, 0.32],
  EDGE = 0.72, // a strap's cut edges, darker than its face
  POLISHED = 0.9, // tags (as a figure material reads them): oiled leather, and metal
  METAL = 1.6,
  HALF = 0.008, // half a strap's width
  NOSE_HALF = 0.011, // and the noseband's
  THICK = 0.003, // a strap's thickness
  GAP = 0.0008, // between the skin and a strap
  CROWN_Z = -0.012, // the headpiece, just behind the ears
  CROWN_FROM = 0.25, // the angle on the side of the head where the headpiece turns down into a cheekpiece
  BROW_TOP = 0.058, // the browband on the middle of the forehead
  NOSE_Z = 0.215, // the noseband over the face; under the jaw it lies NOSE_DROP further forward
  NOSE_DROP = 0.012,
  RING = 0.019, // a ring of the bit, and the round of its iron
  WIRE = 0.0028,
  // the cheekpiece, below the headpiece: down behind the eye, then forward along the cheek to the ring (z forward, y up)
  CHEEK = [
    [0.02, 0.012],
    [0.05, 0],
    [0.09, -0.014],
    [0.14, -0.024],
    [0.19, -0.031],
    [0.24, -0.036],
    [0.272, -0.037],
  ];

// Each level of detail (0 far, 1 between, 2 near): points to a span of a strap, whether its edges are drawn, the points round a
// ring and round its iron
const SPANS = [1, 2, 3],
  EDGES = [false, false, true],
  ROUND = [6, 10, 16],
  IRON = [3, 4, 4];

const scale = (v, c) => [v[0] * c, v[1] * c, v[2] * c],
  unit = v => scale(v, 1 / (Math.hypot(v[0], v[1], v[2]) || 1)),
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  // v with its part along n taken out, made unit: a direction lying in the surface n is the normal of
  flat = (v, n) => {
    const d = v[0] * n[0] + v[1] * n[1] + v[2] * n[2];
    return unit([v[0] - n[0] * d, v[1] - n[1] * d, v[2] - n[2] * d]);
  };

// A strap through the points of its middle line ([x, y, z, nx, ny, nz] each, the normal its face's), `half` wide: its face and,
// when `edges`, its two cut edges down to the skin. closed: the last point runs on to the first.
function strap(b, pts, half, k, edges, closed = false) {
  const n = pts.length,
    rows = pts.map((P, i) => {
      const A = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)],
        B = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)],
        nrm = [P[3], P[4], P[5]],
        across = unit(cross([B[0] - A[0], B[1] - A[1], B[2] - A[2]], nrm)),
        corner = (w, h) => [P[0] + across[0] * w + nrm[0] * h, P[1] + across[1] * w + nrm[1] * h, P[2] + across[2] * w + nrm[2] * h],
        top = THICK * k * 0.5,
        w = half * k;
      return { nrm, across, L: corner(w, top), R: corner(-w, top), l: corner(w, -top), r: corner(-w, -top) };
    }),
    v = (p, nrm, c) => [p[0], p[1], p[2], nrm[0], nrm[1], nrm[2], LEATHER[0] * c, LEATHER[1] * c, LEATHER[2] * c];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = rows[i],
      c = rows[(i + 1) % n];
    facet(b, v(a.L, a.nrm, 1), v(a.R, a.nrm, 1), v(c.R, c.nrm, 1), v(c.L, c.nrm, 1), BONE.head);
    if (!edges) continue;
    facet(b, v(a.L, a.across, EDGE), v(a.l, a.across, EDGE), v(c.l, c.across, EDGE), v(c.L, c.across, EDGE), BONE.head);
    const ia = scale(a.across, -1),
      ic = scale(c.across, -1);
    facet(b, v(a.R, ia, EDGE), v(c.R, ic, EDGE), v(c.r, ic, EDGE), v(a.r, ia, EDGE), BONE.head);
  }
}

// A ring of iron round `at`, in the plane across `axis`, `up` one of its directions
function ring(b, at, axis, up, k, q) {
  const side = cross(axis, up),
    M = ROUND[q],
    N = IRON[q],
    point = (i, j) => {
      const f = (i / M) * Math.PI * 2,
        g = (j / N) * Math.PI * 2,
        u = [0, 1, 2].map(c => up[c] * Math.cos(f) + side[c] * Math.sin(f)),
        d = [0, 1, 2].map(c => u[c] * Math.cos(g) + axis[c] * Math.sin(g));
      return [0, 1, 2].map(c => at[c] + (u[c] * RING + d[c] * WIRE) * k).concat(d, STEEL);
    };
  for (let i = 0; i < M; i++)
    for (let j = 0; j < N; j++) facet(b, point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1), BONE.head);
}

// Bridles the head being built (b.M its place). k: the head's size; q: the detail. Returns where each rein is buckled to its
// ring, in the head's own frame: { 1: [x, y, z], -1: [x, y, z] }.
function bridle(b, k, q) {
  const H = headSkin(k),
    spans = SPANS[q],
    lift = GAP + THICK * 0.5,
    bits = {},
    // the points of a line drawn through `marks` ([z, a] each, z in head lengths), `spans` to each step between them
    line = (marks, out) => {
      const pts = [];
      for (let i = 0; i < marks.length - 1; i++)
        for (let j = 0; j < spans; j++) {
          const t = j / spans,
            z = marks[i][0] + (marks[i + 1][0] - marks[i][0]) * t,
            a = marks[i][1] + (marks[i + 1][1] - marks[i][1]) * t;
          pts.push(H.at(z * k, a, (lift + out(z, a)) * k));
        }
      const [z, a] = marks.at(-1);
      pts.push(H.at(z * k, a, (lift + out(z, a)) * k));
      return pts;
    },
    // a cheekpiece rides over the noseband where they cross
    overNose = z => THICK * sstep(0.022, 0.008, Math.abs(z - NOSE_Z - NOSE_DROP * 0.3)),
    // the headpiece over the poll and both cheekpieces, as one strap from the right ring to the left
    cheekMarks = s => {
      const a = (z, y) => (s > 0 ? H.angleOf(z * k, y * k) : Math.PI - H.angleOf(z * k, y * k));
      return [[CROWN_Z, s > 0 ? CROWN_FROM : Math.PI - CROWN_FROM], ...CHEEK.map(([z, y]) => [z, a(z, y)])];
    },
    crown = [];
  for (let i = 0; i <= 6; i++) crown.push([CROWN_Z, CROWN_FROM + ((Math.PI - 2 * CROWN_FROM) * i) / 6]);
  const ends = {};
  for (const s of [1, -1]) {
    // the ring at the corner of the mouth, standing just off the lips
    const corner = H.side(MOUTH[2] * k, MOUTH[0] * k, s, 0),
      axis = [corner[3], corner[4], corner[5]],
      up = flat([0, 1, 0], axis),
      forward = flat([0, 0, 1], axis),
      at = [0, 1, 2].map(c => corner[c] + axis[c] * (WIRE + 0.002) * k);
    b.tv = METAL;
    ring(b, at, axis, up, k, q);
    bits[s] = [0, 1, 2].map(c => at[c] - forward[c] * RING * k);
    // the cheekpiece's end is buckled round the top of the ring
    ends[s] = [0, 1, 2].map(c => at[c] + up[c] * RING * k).concat(axis);
  }
  b.tv = POLISHED;
  const right = line(cheekMarks(1), overNose),
    left = line(cheekMarks(-1), overNose),
    over = line(crown, () => 0);
  strap(b, [ends[1], ...right.reverse(), ...over.slice(1, -1), ...left, ends[-1]], HALF, k, EDGES[q]);
  // the browband: from where each cheekpiece leaves the headpiece, forward over the forehead in front of the ears
  const brow = [];
  for (let i = 0; i <= 8; i++) {
    const a = CROWN_FROM + ((Math.PI - 2 * CROWN_FROM) * i) / 8;
    brow.push([CROWN_Z + (BROW_TOP - CROWN_Z) * Math.sin(a) ** 1.5, a]);
  }
  strap(
    b,
    line(brow, (z, a) => THICK * (1 - Math.sin(a))),
    HALF,
    k,
    EDGES[q],
  );
  // the noseband, all the way round
  const nose = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    nose.push([NOSE_Z + NOSE_DROP * 0.5 * (1 - Math.sin(a)), a]);
  }
  nose.push([NOSE_Z + NOSE_DROP * 0.5, Math.PI * 2]);
  strap(b, line(nose, () => 0).slice(0, -1), NOSE_HALF, k, EDGES[q], true);
  return bits;
}

export { bridle };
