/**
 * Build a domestic hen's sculpted skull, two-part curved horn beak, continuous serrated red comb, pendant wattles, earlobes and eyes.
 * @module
 */

import * as THREE from 'three';
import { C, TRS } from './primitives.js';
import { EYE_TAG, tube } from './animal-skin.js';

const RED = 0x9e1c18, // comb and wattles
  EARLOBE = 0xc97e6e, // pale flesh earlobe behind the eye
  HORN = 0xc49546, // the beak
  EYE = 0x9e5e16, // warm amber iris
  PUPIL = 0x161210,
  CHAIN = [0],
  BEAD = new THREE.IcosahedronGeometry(0.5, 0);

/**
 * Blend two linear RGB triples by clamped fraction `t`, scaling by brightness `k` and writing material `tag` into `out[3]`.
 * @param {number[]} out Four-element colour/tag target `[r, g, b, tag]`.
 * @param {number[]} a Start linear RGB triple.
 * @param {number[]} b End linear RGB triple.
 * @param {number} t Blend factor (clamped to `[0, 1]`).
 * @param {number} [k=1] Brightness multiplier.
 * @param {number} [tag=0] Surface material tag.
 */
function shadeHen(out, a, b, t, k = 1, tag = 0) {
  const f = Math.max(0, Math.min(1, t));
  out[0] = (a[0] + (b[0] - a[0]) * f) * k;
  out[1] = (a[1] + (b[1] - a[1]) * f) * k;
  out[2] = (a[2] + (b[2] - a[2]) * f) * k;
  out[3] = tag;
}

/**
 * Append a hen's head (skull, two-part beak, serrated single comb, wattles, earlobes and glossy eyes) in the builder's
 * active head transform frame.
 * @param {import('./builder.js').GeometryBuilder} b Target geometry builder with `b.M` set to the head transform.
 * @param {number[][]} cols Linear RGB triples `[body, hackles, tail, wingTips]` for the hen's coat.
 */
function henHead(b, cols) {
  const hackle = cols[1],
    red = C(RED),
    redDark = red.map(v => v * 0.82),
    horn = C(HORN),
    hornDark = horn.map(v => v * 0.78),
    lobe = C(EARLOBE);
  // Smooth lofted avian skull tapering forward to the beak base
  tube(
    b,
    [
      [0.002, -0.026, 0, 0, 0, 0],
      [0.002, -0.018, 0.019, 0.021, 0.021, 0, 2],
      [0.003, 0.001, 0.021, 0.024, 0.022, 0, 2.05],
      [-0.001, 0.018, 0.015, 0.016, 0.016, 0, 2],
      [-0.005, 0.028, 0, 0, 0, 0],
    ],
    {
      chain: CHAIN,
      sub: 2,
      around: 10,
      coat: (col, x, y, z) => {
        // Slight reddish face skin right around the eye and cheek
        const face = z > 0.004 && y < 0.014 && Math.abs(x) > 0.014 ? 0.35 : 0;
        shadeHen(col, hackle, red, face, 0.98, 0);
      },
    },
  );
  // Upper mandible: gently arched and pointed horn beak
  tube(
    b,
    [
      [-0.001, 0.02, 0.009, 0.0085, 0.004, 0, 2.1],
      [-0.002, 0.032, 0.0065, 0.0065, 0.0025, 0, 2.2],
      [-0.007, 0.044, 0.003, 0.0032, 0.0015, 0, 2.1],
      [-0.011, 0.05, 0, 0, 0, 0],
    ],
    {
      chain: CHAIN,
      sub: 1,
      around: 8,
      coat: (col, x, y, z, nx, ny, nz, a, v) => shadeHen(col, hornDark, horn, v * 0.9, 1, 1),
    },
  );
  // Lower mandible tucked cleanly under the upper beak
  tube(
    b,
    [
      [-0.006, 0.02, 0.0075, 0.003, 0.0055, 0, 2],
      [-0.007, 0.033, 0.0045, 0.002, 0.0035, 0, 2],
      [-0.009, 0.042, 0, 0, 0, 0],
    ],
    {
      chain: CHAIN,
      sub: 1,
      around: 6,
      coat: col => shadeHen(col, hornDark, horn, 0.35, 0.95, 1),
    },
  );
  // Continuous serrated single comb running front-to-back along the crown (four distinct rounded points)
  tube(
    b,
    [
      [0.018, -0.024, 0, 0, 0, 0],
      [0.024, -0.018, 0.0034, 0.013, 0.007, 0, 2.3],
      [0.024, -0.011, 0.0032, 0.009, 0.006, 0, 2.2],
      [0.026, -0.004, 0.0036, 0.018, 0.006, 0, 2.3],
      [0.025, 0.003, 0.0032, 0.011, 0.006, 0, 2.2],
      [0.025, 0.01, 0.0036, 0.019, 0.006, 0, 2.3],
      [0.023, 0.017, 0.0032, 0.01, 0.006, 0, 2.2],
      [0.019, 0.023, 0.003, 0.014, 0.005, 0, 2.2],
      [0.013, 0.027, 0, 0, 0, 0],
    ],
    {
      chain: CHAIN,
      sub: 1,
      around: 8,
      coat: (col, x, y) => shadeHen(col, redDark, red, (y - 0.016) * 38, 1, 1),
    },
  );
  // Pendant wattles, earlobes, and glossy amber eyes with dark pupils
  for (const s of [-1, 1]) {
    tube(
      b,
      [
        [-0.011, 0.016, 0, 0, 0, 0],
        [-0.017, 0.018, 0.0036, 0.006, 0.0055, 0, 2.1],
        [-0.027, 0.018, 0.0042, 0.0075, 0.0065, 0, 2.1],
        [-0.035, 0.016, 0, 0, 0, 0],
      ],
      {
        x: s * 0.0075,
        side: s,
        chain: CHAIN,
        sub: 1,
        around: 6,
        coat: (col, x, y) => shadeHen(col, redDark, red, (y + 0.036) * 40, 1, 1),
      },
    );
    b.tv = 1;
    b.add(BEAD, lobe, TRS(s * 0.02, -0.006, -0.004, 0.005, 0.011, 0.009));
    b.tv = EYE_TAG;
    b.add(BEAD, C(EYE), TRS(s * 0.018, 0.007, 0.009, 0.01, 0.01, 0.01));
    b.add(BEAD, C(PUPIL), TRS(s * 0.0215, 0.007, 0.0105, 0.0055, 0.0055, 0.0055));
    b.tv = 0;
  }
}

export { henHead, shadeHen };
