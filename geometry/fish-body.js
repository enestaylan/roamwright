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
    mix: (r, c) => Math.max(0, -Math.sin((c * Math.PI * 2) / sides)) ** 0.75,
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
  gb.bone = pivots.length;
  oval(0, lipY - 0.007, lipZ, mouthWidth, 0.024, jawLength, belly);
  oval(0, lipY + 0.006, lipZ + 0.001, mouthWidth * 0.95, 0.015, jawLength * 0.97, throat);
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
        const x = side * mouthWidth * 0.87 * Math.sin(angle),
          z = lipZ + jawLength * 0.88 * Math.cos(angle);
        for (const upper of [false, true]) {
          gb.bone = upper ? 0 : pivots.length;
          const base = lipY + (upper ? 0.049 : 0.014);
          const tip = base + (upper ? -0.026 : 0.021);
          tube(
            [
              [x, base, z],
              [x * 0.99, base * 0.4 + tip * 0.6, z - 0.001],
              [x * 0.96, tip, z - 0.004],
            ],
            [0.007, 0.0037, 0.0004],
            ivory,
          );
        }
      }
    }
    gb.bone = 0;
    const [x, y, z, r] = form.eye;
    oval(side * x, y, z, r * 0.68, r, r, C(form.iris));
    oval(side * (x + r * 0.47), y, z + r * 0.12, r * 0.35, r * 0.69, r * 0.64, C(0x202424));
    for (const path of form.barbels ?? []) {
      tube(
        path.map(([a, b, c]) => [a * side, b, c]),
        path.map((_, i) => 0.005 * (1 - i / (path.length - 0.92))),
        fin,
      );
    }
    for (const [i, z] of (form.gills ?? []).entries()) {
      const width = form.gillWidth - i * 0.001;
      tube(
        [
          [side * width, 0.03, z],
          [side * (width + 0.006), 0, z - 0.006],
          [side * (width - 0.004), -0.031, z - 0.005],
        ],
        [0.001, 0.0023, 0.0008],
        throat,
      );
    }
  }
  return gb.parts(true);
}
