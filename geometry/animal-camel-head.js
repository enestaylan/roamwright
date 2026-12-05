import { lerp, sstep } from '../math/scalar.js';
import { TRS } from './primitives.js';
import { SHAPES } from './animal-shapes.js';
import { eye, leaf, tube } from './animal-skin.js';
import { BONE } from '../motion/quadruped.js';

// ════════════════════════════════════════════════════════════════════════
//  A camel's head (animal-camel-body.js), laid out in withers heights from the poll, its face down +z: a rounded skull behind large eyes
//  under heavy brows, small round ears set far back, a long narrow face, slit nostrils on top of the snout, and the soft upper
//  lip cleft down its middle and hanging over the lower. The builder's matrix is set to the head's frame before it is called.
//  Also the colours of the camel's skin that both modules use.
// ════════════════════════════════════════════════════════════════════════
const CALLUS = [0.36, 0.3, 0.26], // the bare, horny pads it kneels on
  PAD = [0.3, 0.27, 0.25], // the soles of its feet and its nails
  HIDE_TAG = 0.45, // the tag of its short coat: a little sheen (as a figure material reads its tags)
  PAD_TAG = 0.25, // and of bare rough skin
  MOUTH = [0.18, 0.15, 0.13],
  EAR_IN = [0.45, 0.38, 0.33],
  EYE = [0.03, 0.022, 0.018],
  LENGTH = 0.31; // poll to lip, withers heights

// The head: q its detail; coat the body's coat, which the face carries on, paler and greyer over the muzzle.
function camelHead(b, q, coat) {
  const eyeAt = [0.056, 0.014, 0.075],
    nostril = [0.021, 0.006, 0.272],
    face = (col, x, y, z, nx, ny, nz) => {
      coat(col, x, y, z, nx, ny, nz);
      const ax = Math.abs(x),
        muzzle = sstep(0.18, 0.26, z),
        slit = sstep(0.006, 0.0015, Math.hypot((ax - nostril[0]) * 1.6, y - nostril[1], (z - nostril[2]) * 0.45)),
        mouth =
          sstep(0.006, 0.0015, Math.abs(y + 0.047 - (z - 0.2) * 0.12)) * sstep(0.17, 0.2, z) * sstep(0.02, 0.012, Math.abs(ax - 0.028)),
        cleft = sstep(0.004, 0.001, ax) * sstep(0.27, 0.29, z) * sstep(-0.005, -0.02, y),
        rim = sstep(0.022, 0.016, Math.hypot(ax - eyeAt[0], y - eyeAt[1], z - eyeAt[2]));
      for (let i = 0; i < 3; i++) {
        col[i] = lerp(col[i], col[i] * 0.88 + 0.06, muzzle * 0.6);
        col[i] = lerp(col[i], MOUTH[i], Math.max(slit, mouth, cleft, rim * 0.6));
      }
    };
  tube(
    b,
    [
      [0.0, -0.035, 0, 0, 0, 0],
      [-0.005, -0.02, 0.045, 0.04, 0.05, 0, 2.4],
      [-0.012, 0.02, 0.058, 0.048, 0.07, 0, 2.6],
      [-0.014, 0.07, 0.059, 0.049, 0.07, 0, 2.6],
      [-0.017, 0.12, 0.047, 0.042, 0.058, 0.4, 2.6],
      [-0.021, 0.17, 0.037, 0.036, 0.047, 0.5, 2.5],
      [-0.025, 0.215, 0.033, 0.033, 0.042, 0.5, 2.5],
      [-0.029, 0.255, 0.035, 0.034, 0.041, 0.5, 2.6],
      [-0.034, 0.285, 0.033, 0.03, 0.036, 0.5, 2.6],
      [-0.038, 0.303, 0.024, 0.02, 0.025, 0.5, 2.4],
      [-0.04, LENGTH, 0, 0, 0, 0.5],
    ],
    {
      chain: [BONE.head, BONE.jaw],
      around: [8, 12, 16][q],
      sub: [2, 2, 3][q],
      coat: face,
      droop: 0.6,
      // the eyes' sockets under a heavy brow, the round of the jowl, the nostrils' slits, the cleft of the upper lip, and the mouth's
      // line where the hanging upper lip lies over the lower
      warp: (Q, n) => {
        const x = Q[n],
          y = Q[n + 1],
          z = Q[n + 2],
          ax = Math.abs(x),
          brow = sstep(0.03, 0.008, Math.hypot(ax - eyeAt[0] + 0.004, y - eyeAt[1] - 0.02, z - eyeAt[2] + 0.004)),
          socket = sstep(0.022, 0.01, Math.hypot(ax - eyeAt[0], y - eyeAt[1] + 0.004, z - eyeAt[2] - 0.01)),
          jowl = sstep(0.05, 0.012, Math.hypot(y + 0.055, z - 0.03)) * sstep(0.02, 0.05, ax),
          slit = sstep(0.008, 0.002, Math.hypot((ax - nostril[0]) * 1.5, y - nostril[1], (z - nostril[2]) * 0.5)),
          cleft = sstep(0.008, 0.0, ax) * sstep(0.265, 0.295, z) * sstep(0.0, -0.02, y),
          mouth = sstep(0.01, 0.0, Math.abs(y + 0.047 - (z - 0.2) * 0.12)) * sstep(0.17, 0.21, z);
        Q[n] += Math.sign(x) * (0.008 * brow - 0.004 * socket + 0.01 * jowl - 0.002 * mouth);
        Q[n + 1] += 0.006 * brow - 0.003 * slit;
        Q[n + 2] -= 0.008 * cleft;
      },
      bind: (bw, x, y, z) => {
        bw[0] = BONE.head;
        bw[1] = BONE.jaw;
        bw[2] = 1 - sstep(0.06, 0.14, z) * sstep(-0.04, -0.06, y + (z - 0.2) * 0.12);
      },
    },
  );
  [-1, 1].forEach(s => {
    b.bone = BONE.head;
    eye(b, s * (eyeAt[0] - 0.006), eyeAt[1], eyeAt[2], 0.022, 0.021, 0.026, EYE, s * 0.55);
    // the heavy upper lid over it, a fold of the face's skin
    const lid = [0, 0, 0, 0];
    face(lid, s * eyeAt[0], eyeAt[1] + 0.012, eyeAt[2], s, 0.5, 0);
    b.tv = HIDE_TAG;
    b.add(SHAPES.sph, lid, TRS(s * (eyeAt[0] - 0.002), eyeAt[1] + 0.008, eyeAt[2] - 0.001, 0.026, 0.014, 0.03, s * 0.55, -0.25));
    const col = [0, 0, 0, 0],
      base = [s * 0.04, 0.034, -0.002],
      up = [s * 0.5, 0.75, -0.45],
      front = [s * 0.4, 0.15, 0.9];
    coat(col, base[0], base[1], base[2], 0, 1, 0);
    b.tv = HIDE_TAG;
    leaf(
      b,
      base,
      up,
      [up[1] * front[2] - up[2] * front[1], up[2] * front[0] - up[0] * front[2], up[0] * front[1] - up[1] * front[0]],
      front,
      0.042,
      0.04,
      0.9,
      1,
      col,
      EAR_IN,
      s < 0 ? BONE.earL : BONE.earR,
      0,
      true, // on both faces: every herd draws it on the figure material, which shows one side of a triangle
    );
  });
}

export { CALLUS, HIDE_TAG, PAD, PAD_TAG, camelHead };
