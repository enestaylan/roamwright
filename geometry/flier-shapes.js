import * as THREE from 'three';
import { TAU } from '../math/scalar.js';

// ════════════════════════════════════════════════════════════════════════
//  The shapes of small fliers (moths, flies, small winged lizards or bats, the wings of a larger flier), each nose to +z, in
//  metres, its wings spread level. Each vertex carries its colour and aW: 0 on the body, and on a wing how far out along it the
//  vertex lies from the wing's hinge, which a vertex shader beats about (`createSwarm`, `createLongFlierCompany`). Arithmetic
//  only, so a pool's workers can build them: a shape is handed over as its arrays (`flierArrays`) and the page makes its geometry.
// ════════════════════════════════════════════════════════════════════════

/**
 * A moth's look: `span` its wingspan in metres, and the linear colours of its `body`, its forewings (`wing`), the darker `band`
 * and spot across them, and its hindwings (`hind`). The default is a small brown moth such as flutters round a lamp.
 */
export const MOTH_LOOK = {
  span: 0.05,
  body: [0.32, 0.26, 0.2],
  wing: [0.5, 0.43, 0.34],
  band: [0.33, 0.27, 0.21],
  hind: [0.58, 0.5, 0.4],
};

/**
 * A builder of plain triangles with a colour and a wing weight to each corner, for a flier's shape.
 *
 * - `tri(a, b, c, colour, weights = [0, 0, 0])`: one triangle of three [x, y, z] corners, one linear colour, and each corner's
 *   wing weight (metres out from the hinge; 0 on the body).
 * - `spindle(rings, colour, around = 6, shade = null)`: a body along z, closed at both ends; `rings` are [z, half width, half
 *   height, centre y] in metres, `around` points to a ring, and `shade(ring, point)` may colour each quad instead of `colour`.
 * - `geometry()`: a THREE.BufferGeometry with position, color, aW and its computed normals.
 *
 * @returns {{ tri: Function, spindle: Function, geometry: () => THREE.BufferGeometry }}
 */
export function shapeBuilder() {
  const P = [],
    C = [],
    W = [];
  return {
    tri(a, b, c, col, w = [0, 0, 0]) {
      P.push(...a, ...b, ...c);
      for (let i = 0; i < 3; i++) C.push(...col);
      W.push(...w);
    },
    spindle(rings, col, around = 6, shade = null) {
      const at = (r, j) => {
        const a = (j / around) * TAU;
        return [Math.cos(a) * r[1], r[3] + Math.sin(a) * r[2], r[0]];
      };
      for (let i = 0; i < rings.length - 1; i++)
        for (let j = 0; j < around; j++) {
          const a = at(rings[i], j),
            b = at(rings[i], j + 1),
            c = at(rings[i + 1], j),
            d = at(rings[i + 1], j + 1),
            k = shade ? shade(i, j) : col;
          this.tri(a, c, d, k);
          this.tri(a, d, b, k);
        }
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 1));
      g.computeVertexNormals();
      return g;
    },
  };
}

/**
 * A flat wing in the level plane as a fan of triangles from its root, added to a `shapeBuilder`.
 *
 * @param {ReturnType<typeof shapeBuilder>} builder
 * @param {1 | -1} side 1 for the right wing (+x), -1 for its mirror on the left.
 * @param {[number, number]} root The wing's root [x, z] in metres, where the fan starts.
 * @param {[number, number][]} outline The wing's edge as [x, z] points from the leading edge round the tip to the trailing one.
 * @param {(x: number, z: number) => number[]} colourAt The linear colour of the triangle whose middle is at (x, z).
 * @param {number} hinge Metres out from the middle where the wing turns: each corner's weight is how far beyond it the corner lies.
 */
export function wingFan(builder, side, root, outline, colourAt, hinge) {
  const X = p => [side * p[0], 0, p[1]],
    out = p => Math.max(0, p[0] - hinge);
  for (let i = 0; i < outline.length - 1; i++) {
    const a = outline[i],
      b = outline[i + 1],
      mid = [(root[0] + a[0] + b[0]) / 3, (root[1] + a[1] + b[1]) / 3];
    builder.tri(X(root), side > 0 ? X(a) : X(b), side > 0 ? X(b) : X(a), colourAt(mid[0], mid[1]), [
      out(root),
      out(side > 0 ? a : b),
      out(side > 0 ? b : a),
    ]);
  }
}

/**
 * A moth: a furred spindle of a body, the head with its feathered antennae, broad forewings with a darker band and a spot, and the
 * smaller rounded hindwings tucked under their trailing edges. Sizes are shares of half its span.
 *
 * @param {typeof MOTH_LOOK} [look=MOTH_LOOK]
 * @returns {THREE.BufferGeometry}
 */
export function mothShape(look = MOTH_LOOK) {
  const B = shapeBuilder(),
    s = look.span / 2,
    hinge = 0.06 * s;
  B.spindle(
    [
      [0.3 * s, 0, 0, 0],
      [0.26 * s, 0.05 * s, 0.05 * s, 0],
      [0.16 * s, 0.075 * s, 0.07 * s, 0],
      [0.02 * s, 0.08 * s, 0.075 * s, 0],
      [-0.2 * s, 0.065 * s, 0.06 * s, -0.01 * s],
      [-0.42 * s, 0.035 * s, 0.035 * s, -0.02 * s],
      [-0.5 * s, 0, 0, -0.02 * s],
    ],
    look.body,
    5,
  );
  for (const side of [-1, 1]) {
    const S = p => [p[0] * s, p[1] * s];
    // the antenna: a narrow feather swept out and back from the head
    B.tri([side * 0.02 * s, 0.03 * s, 0.26 * s], [side * 0.3 * s, 0.08 * s, 0.5 * s], [side * 0.05 * s, 0.03 * s, 0.24 * s], look.body);
    wingFan(
      B,
      side,
      S([0.06, 0.12]),
      [
        S([0.06, 0.16]),
        S([0.4, 0.14]),
        S([0.75, 0.08]),
        S([1.0, -0.02]),
        S([0.92, -0.16]),
        S([0.6, -0.26]),
        S([0.3, -0.24]),
        S([0.07, -0.08]),
      ],
      (x, z) => {
        const u = x / s,
          w = z / s;
        return Math.abs(u - 0.55 + w * 0.6) < 0.09 ? look.band : Math.hypot(u - 0.45, w + 0.02) < 0.06 ? look.band : look.wing;
      },
      hinge,
    );
    wingFan(
      B,
      side,
      S([0.05, -0.06]),
      [S([0.06, -0.08]), S([0.45, -0.18]), S([0.6, -0.34]), S([0.42, -0.5]), S([0.15, -0.46]), S([0.04, -0.22])],
      () => look.hind,
      hinge,
    );
  }
  return B.geometry();
}

/** A butterfly with broad scalloped hindwings and club-tipped antennae. Colours are linear; span is in metres. */
export function butterflyShape({ span, body, wing, hind, band }) {
  const b = shapeBuilder(),
    s = span / 2;
  b.spindle(
    [
      [0.3, 0.01],
      [0.24, 0.065],
      [0.12, 0.069],
      [-0.05, 0.06],
      [-0.25, 0.035],
      [-0.46, 0.004],
    ].map(([z, r]) => [z * s, r * s, r * s, 0]),
    body,
    6,
  );
  for (const side of [-1, 1]) {
    const xyz = (x, y, z) => [side * x * s, y * s, z * s];
    b.tri(xyz(0.025, 0.04, 0.25), xyz(0.24, 0.11, 0.59), xyz(0.05, 0.04, 0.22), body);
    b.tri(xyz(0.21, 0.1, 0.53), xyz(0.27, 0.115, 0.61), xyz(0.25, 0.11, 0.52), body);
    const contour = points => points.map(([x, z]) => [x * s, z * s]);
    wingFan(
      b,
      side,
      [0.035 * s, 0.08 * s],
      contour([
        [0.045, 0.16],
        [0.44, 0.49],
        [0.81, 0.58],
        [0.96, 0.48],
        [1, 0.29],
        [0.97, 0.15],
        [0.92, 0.12],
        [0.88, 0.03],
        [0.7, -0.08],
        [0.32, -0.12],
        [0.05, -0.06],
      ]),
      x => (x > 0.91 * s ? band : wing),
      0.04 * s,
    );
    wingFan(
      b,
      side,
      [0.035 * s, -0.1 * s],
      contour([
        [0.045, -0.045],
        [0.39, -0.03],
        [0.73, -0.13],
        [0.78, -0.27],
        [0.71, -0.41],
        [0.62, -0.43],
        [0.55, -0.51],
        [0.43, -0.49],
        [0.33, -0.52],
        [0.2, -0.43],
        [0.05, -0.23],
      ]),
      () => hind,
      0.04 * s,
    );
  }
  return b.geometry();
}

/**
 * A fly's look: `len` its body length in metres, and the linear colours of its `body` (abdomen), `thorax` (and head), and
 * `wing`. The default is a small dark fly.
 */
export const FLY_LOOK = {
  len: 0.012,
  body: [0.07, 0.08, 0.07],
  thorax: [0.05, 0.06, 0.05],
  wing: [0.78, 0.8, 0.82],
};

/**
 * A small fly: a spindle body with a darker thorax and head and two narrow wings that beat about their hinge.
 *
 * @param {typeof FLY_LOOK} [look=FLY_LOOK]
 * @returns {THREE.BufferGeometry}
 */
export function flyShape(look = FLY_LOOK) {
  const B = shapeBuilder(),
    l = look.len,
    hinge = 0.04 * l;
  B.spindle(
    [
      [0.5 * l, 0, 0, 0],
      [0.42 * l, 0.1 * l, 0.1 * l, 0],
      [0.3 * l, 0.12 * l, 0.11 * l, 0],
      [0.12 * l, 0.14 * l, 0.13 * l, 0.01 * l],
      [-0.05 * l, 0.17 * l, 0.15 * l, -0.01 * l],
      [-0.35 * l, 0.14 * l, 0.12 * l, -0.02 * l],
      [-0.5 * l, 0, 0, -0.03 * l],
    ],
    look.body,
    5,
    i => (i < 3 ? look.thorax : look.body),
  );
  for (const side of [-1, 1])
    wingFan(
      B,
      side,
      [0.05 * l, 0.18 * l],
      [
        [0.06 * l, 0.22 * l],
        [0.45 * l, 0.1 * l],
        [0.62 * l, -0.12 * l],
        [0.42 * l, -0.24 * l],
        [0.08 * l, 0.06 * l],
      ],
      () => look.wing,
      hinge,
    );
  return B.geometry();
}

/**
 * A flier's shape as the arrays it is made of, to hand from a worker to the page: position, normal, color and aW.
 *
 * @param {THREE.BufferGeometry} geometry A geometry made by `shapeBuilder().geometry()`.
 * @returns {{ position: Float32Array, normal: Float32Array, color: Float32Array, aW: Float32Array }}
 */
export function flierArrays(geometry) {
  const A = geometry.attributes;
  return { position: A.position.array, normal: A.normal.array, color: A.color.array, aW: A.aW.array };
}

/** A narrow-waisted four-winged insect with a banded abdomen, built at the given body length in metres. */
export function waspShape({ len, body, band, wing }) {
  const b = shapeBuilder();
  const rings = [
    [0.48, 0.02, 0.02],
    [0.43, 0.13, 0.1],
    [0.32, 0.13, 0.1],
    [0.28, 0.065, 0.065],
    [0.18, 0.13, 0.14],
    [0.05, 0.105, 0.11],
    [-0.055, 0.035, 0.043],
    [-0.15, 0.1, 0.106],
    [-0.19, 0.12, 0.12],
    [-0.26, 0.125, 0.13],
    [-0.3, 0.117, 0.12],
    [-0.38, 0.089, 0.095],
    [-0.41, 0.067, 0.07],
    [-0.5, 0.003, 0.004],
  ];
  b.spindle(
    rings.map(([z, w, h]) => [z * len, w * len, h * len, 0]),
    body,
    8,
    i => ([1, 7, 9, 11].includes(i) ? band : body),
  );
  for (const side of [-1, 1]) {
    const xy = (x, z) => [x * len, z * len];
    const xyz = (x, y, z) => [side * x * len, y * len, z * len];
    // Three bent legs under each side, plus an elbowed antenna pointing forward.
    for (const z of [0.23, 0.14, 0.058]) {
      const spread = (0.14 - z) * 1.7;
      b.tri(xyz(0.068, -0.025, z), xyz(0.215, -0.095, z - spread), xyz(0.08, -0.035, z - 0.028), body);
      b.tri(xyz(0.199, -0.087, z - spread), xyz(0.262, -0.16, z - spread - 0.045), xyz(0.218, -0.104, z - spread), body);
    }
    b.tri(xyz(0.064, 0.058, 0.421), xyz(0.19, 0.14, 0.52), xyz(0.087, 0.062, 0.424), body);
    b.tri(xyz(0.177, 0.139, 0.51), xyz(0.244, 0.125, 0.61), xyz(0.202, 0.14, 0.52), body);
    wingFan(
      b,
      side,
      xy(0.06, 0.19),
      [xy(0.06, 0.22), xy(0.42, 0.21), xy(0.7, 0.03), xy(0.69, -0.053), xy(0.48, -0.085), xy(0.07, 0.115)],
      () => wing,
      0.055 * len,
    );
    wingFan(
      b,
      side,
      xy(0.06, 0.08),
      [xy(0.06, 0.1), xy(0.46, -0.06), xy(0.47, -0.13), xy(0.34, -0.14), xy(0.07, 0.045)],
      () => wing,
      0.055 * len,
    );
  }
  return b.geometry();
}
