import * as THREE from 'three';
import { lerp } from '../math/scalar.js';
import { tube } from './animal-skin.js';
import {
  CORVID_LOOK,
  CORVID_NECK,
  CORVID_SIT,
  NO_BONES,
  corvidBody,
  corvidHead,
  corvidPalette,
  feather,
  lerp3,
  placeIn,
  unit,
} from './flier-corvid-body.js';

// ════════════════════════════════════════════════════════════════════════
//  A large corvid's wings (`flier-corvid-body.js` builds the rest): folded along the body over the tail, or spread in flight with
//  the outer primaries narrowed into the fingers it soars on; and a whole bird perched with its wings folded, drawn into a builder
//  with the rest of a scene's still parts.
// ════════════════════════════════════════════════════════════════════════

/**
 * A wing folded along the body, in the body's frame (the caller moves it to its shoulder): the coverts over the shoulder, the
 * primaries beneath, crossing over the tail, the secondaries over them and the tertials on top, over the back. Without `fine` the
 * coverts' feathers are left to the surface's colour.
 *
 * @param {object} b The builder (`GB`).
 * @param {1 | -1} s The side: 1 the right wing.
 */
export function foldedCorvidWing(b, s, coat, tip, fine = true) {
  const col = [0, 0, 0, 0],
    out = unit(s * 0.95, 0.3, 0),
    X = p => [p[0] * s, p[1], p[2]];
  for (let i = 0; i < 9; i++) {
    const u = i / 8,
      root = X([0.185 - 0.004 * u, lerp(0.62, 0.56, u), lerp(0.1, 0.0, u)]),
      mid = X([0.15 - 0.003 * i, 0.44 - 0.01 * u, -0.22]),
      end = X([lerp(0.07, 0.03, u), lerp(0.27, 0.24, u), lerp(-0.6, -0.64, u)]);
    coat(col, root[0], root[1], root[2], out[0], out[1], out[2]);
    feather(b, root, mid, end, out, 0.032, col, tip, 5);
  }
  for (let i = 0; i < 9; i++) {
    const u = i / 8,
      lift = 0.004 * (8 - i),
      root = X([0.18 + lift, lerp(0.6, 0.5, u), lerp(0.05, -0.12, u)]),
      end = X([lerp(0.175, 0.15, u) + lift, lerp(0.4, 0.36, u), lerp(-0.27, -0.36, u)]);
    coat(col, root[0], root[1], root[2], out[0], out[1], out[2]);
    feather(b, root, lerp3(root, end, 0.5), end, out, 0.04, col, tip);
  }
  const back = unit(s * 0.55, 0.83, 0);
  for (let i = 0; i < 3; i++) {
    const u = i / 2,
      root = X([0.17, lerp(0.62, 0.57, u), lerp(0.02, -0.06, u)]),
      end = X([lerp(0.12, 0.1, u), lerp(0.46, 0.44, u), lerp(-0.27, -0.31, u)]);
    coat(col, root[0], root[1], root[2], back[0], back[1], back[2]);
    feather(b, root, lerp3(root, end, 0.5), end, back, 0.046, col, tip);
  }
  // the coverts: a pad over the shoulder in short feathers that lie back
  tube(
    b,
    [
      [0.71, 0.15, 0, 0, 0, 0],
      [0.69, 0.12, 0.03, 0.05, 0.05, 0],
      [0.63, 0.04, 0.04, 0.075, 0.07, 0],
      [0.55, -0.06, 0.035, 0.07, 0.06, 0],
      [0.48, -0.13, 0.02, 0.05, 0.04, 0],
      [0.45, -0.16, 0, 0, 0, 0],
    ],
    {
      chain: NO_BONES,
      x: s * 0.152,
      side: s,
      around: 12,
      sub: 2,
      coat,
      lay: 1,
      droop: 0.1,
      fur:
        fine &&
        ((o, x, y, z, nx) => {
          if (nx * s < 0.2) return false;
          o[0] = 0.05;
          o[1] = 0.06;
          o[2] = 0.032;
          o[3] = 2;
          o[4] = 1.2;
        }),
    },
  );
}

/**
 * A wing spread in flight, about its shoulder: two rows of coverts along the arm, the secondaries trailing from it, and the
 * primaries fanned from the wrist, the outer five narrowed into fingers.
 *
 * @param {object} b The builder (`GB`).
 * @param {1 | -1} s The side: 1 the right wing.
 */
export function spreadCorvidWing(b, s, coat, tip) {
  const col = [0, 0, 0, 0],
    out = [0, 1, 0],
    X = p => [p[0] * s, p[1], p[2]];
  for (let i = 0; i < 11; i++) {
    const u = i / 10,
      root = X([lerp(0.04, 0.52, u), 0.005 * u, -0.01]),
      end = X([lerp(0.07, 0.56, u), 0.01 * u - 0.01, -0.31 + 0.02 * u]);
    coat(col, root[0], root[1], root[2], 0, 1, 0);
    feather(b, root, lerp3(root, end, 0.5), end, out, 0.03, col, tip);
  }
  for (let i = 0; i < 10; i++) {
    const u = i / 9,
      angle = lerp(-1.25, 0.08, u), // from back along the wing's trailing edge round to out past the wrist
      len = lerp(0.42, 0.6, Math.min(1, u * 1.4)) - (u > 0.9 ? 0.05 : 0),
      root = X([lerp(0.52, 0.6, u), 0.01, lerp(-0.01, 0.04, u)]),
      dir = X([Math.cos(angle), 0.04 + 0.06 * u, Math.sin(angle)]),
      end = [root[0] + dir[0] * len, root[1] + dir[1] * len, root[2] + dir[2] * len];
    coat(col, root[0], root[1], root[2], 0, 1, 0);
    feather(b, root, lerp3(root, end, 0.5), end, out, u > 0.5 ? 0.022 : 0.032, col, tip, 5);
  }
  for (const [z, len, n] of [
    [0.06, 0.14, 9],
    [0.02, 0.17, 10],
  ])
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1),
        root = X([lerp(0.02, 0.6, u), 0.012 + 0.005 * (1 - u), z]),
        end = X([lerp(0.04, 0.66, u), 0.01, z - len]);
      coat(col, root[0], root[1], root[2], 0, 1, 0);
      feather(b, root, lerp3(root, end, 0.5), end, out, 0.036, col, tip, 2);
    }
}

/**
 * A corvid perched with its wings folded, drawn into the builder b in the frame F (its feet at F's origin, nose to F's +z), of one
 * mesh with the rest of a scene's still parts; its contour feathers are left to the surface's colour (a bird of a roost, seen from
 * further off).
 *
 * @param {object} b The builder (`GB`).
 * @param {THREE.Matrix4} F
 * @param {typeof CORVID_LOOK} [look=CORVID_LOOK] Its `height` is not read: F carries the bird's size.
 */
export function drawPerchedCorvid(b, F, look = CORVID_LOOK) {
  const { coat, horn, tip } = corvidPalette(look),
    frame = F.clone(), // F may be a matrix its maker reuses, which the eyes' placing would change under us
    local = new THREE.Matrix4();
  corvidBody(b, coat, horn, tip, frame, false);
  placeIn(b, frame, local.makeTranslation(CORVID_NECK[0], CORVID_NECK[1], CORVID_NECK[2]));
  corvidHead(b, coat, horn, tip);
  placeIn(b, frame, local.makeTranslation(0, -CORVID_SIT, 0));
  for (const s of [-1, 1]) foldedCorvidWing(b, s, coat, tip, false);
  b.M = null;
}
