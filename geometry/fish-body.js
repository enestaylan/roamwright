import { GB } from './builder.js';
import { C, TRS, plainUnitShapes } from './primitives.js';
import { membrane } from './membrane.js';
import { sweepTube } from './swept-tube.js';

const shapes = plainUnitShapes();
// Coordinates are fractions of total length. The forward third stays firm while
// thrust passes down the narrowing trunk to the base of the caudal fin.
const pivots = [0.15, 0.035, -0.09, -0.22, -0.34, -0.415];

/** Bind positions for a lateral swimmer, facing +z with its centre at the waterline. */
export function fishJoints() {
  const joints = {};
  pivots.forEach((z, i) => {
    joints['spine' + i] = [[0, 0, z], i ? 'spine' + (i - 1) : null];
  });
  joints.jaw = [[0, -0.02, 0.235], 'spine0'];
  return joints;
}

function skinAt(z, out) {
  let i = 0;
  while (i + 1 < pivots.length && z < pivots[i + 1]) i++;
  const j = Math.min(i + 1, pivots.length - 1);
  out[0] = i;
  out[1] = j;
  out[2] = i === j ? 1 : Math.min(1, Math.max(0, (z - pivots[j]) / (pivots[i] - pivots[j])));
}

/**
 * Builds the coloured skin of a finned swimmer as transferable geometry arrays.
 * Sections [z, half width, half depth, centre y] run from snout to caudal base.
 * Fins are strips of paired edge points, in body lengths. Jaw, eyes, barbel
 * lengths and tooth rows vary independently of the body and tail silhouette.
 * @param {object} form
 * @param {boolean} [far=false] Use fewer radial segments for the distant skin.
 */
export function fishBody(form, far = false) {
  const gb = new GB();
  gb.sk = [];
  gb.sk2 = [];
  gb.skw = [];
  gb.tg = [];
  gb.tv = form.surface ?? 0.94;
  const back = C(form.back),
    belly = C(form.belly),
    fin = C(form.fin);
  const sides = far ? 12 : 24;
  const rows = form.sections.map(([z, width, depth, y]) =>
    Array.from({ length: sides + 1 }, (_, i) => {
      const angle = (i * Math.PI * 2) / sides;
      return [width * Math.cos(angle), y + depth * Math.sin(angle), z];
    }),
  );
  membrane(gb, rows, back, null, {
    color2: belly,
    mix: (_, c) => Math.max(0, Math.min(1, (0.2 - Math.sin((c * Math.PI * 2) / sides)) * 1.45)),
    tint: (r, c) => 0.97 + 0.03 * Math.cos(r * 1.2 + c * 0.8),
    bones: (r, c, out) => skinAt(rows[r][c][2], out),
  });
  for (const strip of form.fins) {
    // The raised central rib gives a fin thickness on both sides, including edge-on views.
    const surface = strip.map(([a, b]) => [a, a.map((x, k) => (x + b[k]) * 0.5), b]);
    for (const row of surface) {
      row[1][Math.abs(row[2][0] - row[0][0]) > 0.04 ? 1 : 0] += 0.002;
    }
    membrane(gb, surface, fin, null, { bones: (r, c, out) => skinAt(surface[r][c][2], out) });
  }
  function oval(x, y, z, w, h, l, color) {
    gb.add(shapes.sph, color, TRS(x, y, z, 2 * w, 2 * h, 2 * l));
  }
  function tube(points, radii, color) {
    sweepTube(gb, points, { sides: far ? 5 : 8, color, spline: { radii, rings: 2, bone: gb.bone } });
  }
  const [mouthWidth, lipY, lipZ, jawLength] = form.mouth;
  const throat = C(form.throat ?? 0x4b3938);
  const jawBone = pivots.length;
  // A tapered chin meets the throat at its hinge. The upper half forms the
  // palate of the lower jaw; its free edge follows the curve of the snout.
  const jawSections = [
    [1, 0.016, 0.04],
    [0.93, 0.37, 0.35],
    [0.76, 0.68, 0.68],
    [0.44, 0.9, 0.91],
    [0.09, 1, 1],
    [-0.31, 0.94, 1.36],
    [-0.66, 0.75, 1.65],
    [-0.9, 0.42, 1.5],
    [-1.06, 0.06, 0.6],
  ];
  const jawRows = jawSections.map(([z, width, depth]) =>
    Array.from({ length: sides + 1 }, (_, j) => {
      const theta = (2 * Math.PI * j) / sides,
        h = Math.sin(theta);
      return [
        width * mouthWidth * Math.cos(theta),
        lipY + 0.006 + Math.min(0, h) * depth * 0.034 + Math.max(0, h) * 0.005,
        lipZ + z * jawLength,
      ];
    }),
  );
  membrane(gb, jawRows, belly, null, {
    bone: jawBone,
    color2: throat,
    mix: (_, j) => Math.max(0, Math.min(1, Math.sin((2 * Math.PI * j) / sides) * 6)),
  });
  // The corners of the mouth stretch from the fixed palate to the moving
  // mandible. Their joined back closes the throat in a three-quarter view.
  const corners = [
    [0.99, 0.07],
    [0.87, -0.37],
    [0.53, -0.72],
    [0, -0.86],
    [-0.53, -0.72],
    [-0.87, -0.37],
    [-0.99, 0.07],
  ].map(([x, z]) => [
    [x * mouthWidth, lipY + 0.023, lipZ + z * jawLength],
    [x * mouthWidth * 0.98, lipY + 0.003, lipZ + z * jawLength],
  ]);
  membrane(gb, corners, throat, null, {
    bones: (_, edge, out) => {
      out[0] = out[1] = edge ? pivots.length : 0;
      out[2] = 1;
    },
  });
  const ivory = C(0xc6c0a7);
  for (const side of [-1, 1]) {
    if (form.teeth) {
      for (let i = 0; i < form.teeth; i++) {
        const angle = ((i + 0.5) * Math.PI) / (2 * form.teeth);
        const x = side * mouthWidth * 0.88 * Math.sin(angle),
          z = lipZ + jawLength * 0.91 * Math.cos(angle);
        for (const upper of [false, true]) {
          const base = lipY + (upper ? 0.036 : 0.009);
          const tip = base + (upper ? -0.025 : 0.016) * (0.88 + 0.12 * Math.sin(i * 1.65));
          const w = upper ? 0.0048 : 0.0041;
          const dx = w * Math.cos(angle),
            dz = -side * w * Math.sin(angle);
          const tooth = [
            [
              [x - dx, base, z - dz],
              [x, base + (upper ? 0.002 : -0.002), z + 0.003],
              [x + dx, base, z + dz],
            ],
            [
              [x * 0.985, tip, z - 0.003],
              [x * 0.985, tip, z - 0.003],
              [x * 0.985, tip, z - 0.003],
            ],
          ];
          membrane(gb, tooth, ivory, null, { bone: upper ? 0 : jawBone });
        }
      }
    }
    gb.bone = 0;
    const [x, y, z, r] = form.eye;
    oval(side * x, y, z, r * 0.38, r * 1.08, r * 1.24, back);
    oval(side * (x + r * 0.17), y, z, r * 0.33, r * 0.87, r, C(form.iris));
    oval(side * (x + r * 0.39), y, z + r * 0.04, r * 0.16, r * 0.6, r * 0.68, C(0x282b2a));
    for (const path of form.barbels ?? []) {
      tube(
        path.map(([a, b, c]) => [a * side, b, c]),
        path.map((_, i) => 0.005 * (1 - i / (path.length - 0.92))),
        fin,
      );
    }
    for (const z of form.gills ?? []) {
      // A gill slit lies in the flank at each height of its arc.
      const points = [
        [0.046, 0],
        [0.019, -0.004],
        [-0.005, -0.007],
        [-0.025, -0.005],
        [-0.043, 0],
      ].map(([y, dz]) => {
        const at = Math.max(form.sections.at(-1)[0], Math.min(form.sections[0][0], z + dz)),
          next = Math.max(
            1,
            form.sections.findIndex(section => section[0] <= at),
          );
        const [za, wa, da, ya] = form.sections[next - 1],
          [zb, wb, db, yb] = form.sections[next];
        const u = (at - za) / (zb - za),
          depth = da + (db - da) * u,
          cy = ya + (yb - ya) * u;
        const width = (wa + (wb - wa) * u) * Math.sqrt(Math.max(0, 1 - ((y - cy) / Math.max(depth, 0.0001)) ** 2));
        return [side * (width + 0.0004), y, at];
      });
      tube(points, [0.0003, 0.0012, 0.0015, 0.001, 0.0002], throat);
    }
  }
  return gb.parts(true);
}
