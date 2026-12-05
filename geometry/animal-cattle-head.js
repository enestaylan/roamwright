import * as THREE from 'three';
import { lerp, sstep } from '../math/scalar.js';
import { TRS } from './primitives.js';
import { eye, leaf, tube } from './animal-skin.js';
import { HARD, SHORT } from './animal-cattle-coat.js';
import { BONE } from '../motion/quadruped.js';

// ════════════════════════════════════════════════════════════════════════
//  The head of cattle (animal-cattle-body.js), laid out in head lengths from the poll, its face down +z: the face and the jaw, the eyes,
//  the ears and the horns. The builder's matrix is set to the head's frame before it is called.
// ════════════════════════════════════════════════════════════════════════
const NOSE = [0.07, 0.06, 0.065],
  HORN = [0.78, 0.72, 0.6],
  HORN_TIP = [0.09, 0.08, 0.07],
  EAR_IN = [0.62, 0.5, 0.46],
  WET = 1.8, // a wet nose
  X_AXIS = new THREE.Vector3(1, 0, 0);

// The head: a broad flat brow between the horns, the face narrowing to the cheeks and widening again into the wet muzzle; the
// lower jaw on its hinge; eyes set out at the sides, ears held out under the horns, the horns sweeping out, forward and up.
function cattleHead(b, p, q) {
  const k = p.head,
    w = k * p.narrow, // the head's widths
    eyeAt = [0.102 * w, 0.005 * k, 0.1 * k],
    nostril = [0.042 * w, 0.0, 0.37 * k],
    face = (col, x, y, z, nx, ny) => {
      p.bareHide(col, x, y, z, nx, ny);
      // the bare wet nose with its nostrils, ringed with paler hair; a darker rim round each eye
      const pad = sstep(0.34 * k, 0.37 * k, z) * sstep(-0.06 * k, -0.02 * k, y),
        ring = sstep(0.28 * k, 0.33 * k, z) * (1 - pad),
        hole = sstep(0.02 * k, 0.008 * k, Math.hypot(Math.abs(x) - nostril[0], y - nostril[1], z - nostril[2])),
        rim = sstep(0.03 * k, 0.018 * k, Math.hypot(Math.abs(x) - eyeAt[0], y - eyeAt[1], z - eyeAt[2]));
      for (let i = 0; i < 3; i++) {
        col[i] += (1.02 - col[i]) * ring * 0.5;
        col[i] += (NOSE[i] - col[i]) * Math.max(pad, rim * 0.7);
        col[i] += (NOSE[i] * 0.3 - col[i]) * hole;
      }
      col[3] = lerp(col[3], WET, Math.max(pad, hole));
    };
  tube(
    b,
    [
      [0.02 * k, -0.04 * k, 0, 0, 0, 0],
      [0.01 * k, -0.02 * k, 0.075 * w, 0.05 * k, 0.08 * k, 0, 2.6],
      [0, 0.035 * k, 0.105 * w, 0.05 * k, 0.125 * k, 0, 3],
      [-0.006 * k, 0.105 * k, 0.1 * w, 0.05 * k, 0.135 * k, 0, 3],
      [-0.012 * k, 0.175 * k, 0.085 * w, 0.045 * k, 0.115 * k, 0.4, 2.8],
      [-0.016 * k, 0.25 * k, 0.075 * w, 0.04 * k, 0.085 * w, 0.5, 2.7],
      [-0.016 * k, 0.305 * k, 0.078 * w, 0.04 * k, 0.07 * k, 0.5, 2.9],
      [-0.016 * k, 0.35 * k, 0.083 * w, 0.04 * k, 0.064 * k, 0.5, 3.2],
      [-0.02 * k, 0.375 * k, 0.07 * w, 0.03 * k, 0.05 * k, 0.5, 2.8],
      [-0.024 * k, 0.385 * k, 0, 0, 0, 0.5],
    ],
    {
      chain: [BONE.head, BONE.jaw],
      around: [8, 12, 16][q],
      sub: [2, 2, 3][q],
      coat: face,
      fur: q > 0 && p.furs?.head?.(p, k),
      droop: 0.6,
      // sockets for the eyes under a bony brow, the poll's ridge between the horns, the nostrils
      warp: (Q, n) => {
        const ex = Math.abs(Q[n]) - eyeAt[0],
          ez = Q[n + 2] - eyeAt[2],
          brow = sstep(0.04 * k, 0.012 * k, Math.hypot(ex, Q[n + 1] - eyeAt[1] - 0.028 * k, ez)) * 0.012 * k,
          poll = sstep(0.05 * k, 0.0, Q[n + 2]) * sstep(0.0, 0.03 * k, Q[n + 1]) * 0.012 * k,
          flare = sstep(0.024 * k, 0.006 * k, Math.hypot(Math.abs(Q[n]) - nostril[0], Q[n + 1] - nostril[1], Q[n + 2] - nostril[2]));
        const cheek = sstep(0.07 * k, 0.02 * k, Math.hypot(Q[n + 1] + 0.07 * k, Q[n + 2] - 0.1 * k)) * 0.014 * k; // the round of the jaw's muscle
        Q[n] += Math.sign(Q[n]) * (brow + flare * 0.005 * k + cheek);
        Q[n + 1] += poll;
        Q[n + 2] -= flare * 0.008 * k;
      },
      bind: (bw, x, y, z) => {
        bw[0] = BONE.head;
        bw[1] = BONE.jaw;
        bw[2] = 1 - sstep(0.16 * k, 0.25 * k, z) * sstep(-0.03 * k, -0.06 * k, y);
      },
    },
  );
  [-1, 1].forEach(s => {
    b.bone = BONE.head;
    // The unit sphere is one diameter across. Seat the iris on the cheek with its outside pole clear of the brow.
    const faceFrame = b.M;
    b.M = faceFrame.clone().multiply(TRS(s * eyeAt[0], eyeAt[1], eyeAt[2], 1, 1, 1, 0, -p.dip));
    eye(b, 0, 0, 0, 0.022 * w, 0.027 * k, 0.039 * k, p.wool ? [0.52, 0.31, 0.085] : [0.18, 0.105, 0.045]);
    eye(b, s * 0.009 * w, 0, 0, 0.008 * w, 0.012 * k, 0.025 * k);
    b.M = faceFrame;
    if (p.horn) horn(b, p, q, s);
    const col = [0, 0, 0, 0],
      base = [s * 0.085 * w, -0.005 * k, 0.04 * k],
      out = p.wool ? [s * 0.88, -0.32, -0.22] : [s * 0.9, -0.18, -0.22],
      front = [s * 0.14, 0.3, 0.94];
    p.bareHide(col, base[0], base[1], base[2], 0, 1);
    const earInner = p.wool
      ? [col[0] * 0.7 + 0.12, col[1] * 0.65 + 0.09, col[2] * 0.65 + 0.08]
      : [lerp(col[0], EAR_IN[0], 0.55), lerp(col[1], EAR_IN[1], 0.55), lerp(col[2], EAR_IN[2], 0.55)];
    b.tv = SHORT;
    leaf(
      b,
      base,
      out,
      [out[1] * front[2] - out[2] * front[1], out[2] * front[0] - out[0] * front[2], out[0] * front[1] - out[1] * front[0]],
      front,
      0.155 * k * p.ear,
      0.088 * k * p.ear,
      0.75,
      1,
      col,
      earInner,
      s < 0 ? BONE.earL : BONE.earR,
      0,
      true, // on both faces: every herd draws it on the figure material, which shows one side of a triangle
    );
  });
}

// A horn from the poll's corner: out to the side, then sweeping forward and up to a dark tip, ringed at its base.
function horn(b, p, q, s) {
  const k = p.head,
    [len, fwd, rise] = p.horn,
    M0 = b.M,
    // the horn's path runs in the plane of `out` and `sweep`, given as they stand in the world and turned into the head's frame
    out = new THREE.Vector3(s, 0.12, -0.1).applyAxisAngle(X_AXIS, -p.dip).normalize(),
    sweep = new THREE.Vector3(0, rise, fwd).applyAxisAngle(X_AXIS, -p.dip).normalize(),
    side = new THREE.Vector3().crossVectors(sweep, out).normalize(),
    plane = new THREE.Matrix4().makeBasis(side, sweep, out).setPosition(s * 0.075 * k, 0.03 * k, 0.015 * k),
    L = len * k,
    colour = (col, x, y, z) => {
      const tip = sstep(0.55, 0.95, Math.hypot(y, z) / L);
      for (let i = 0; i < 3; i++) col[i] = lerp(HORN[i], HORN_TIP[i], tip) * (0.92 + 0.08 * Math.sin(Math.hypot(y, z) * 260));
      col[3] = HARD;
    };
  b.M = M0.clone().multiply(plane);
  b.tv = HARD;
  // stations along the curve: [y (towards the sweep), z (outwards)], thickness tapering from the base
  const S = [];
  for (let i = 0, n = 6; i <= n; i++) {
    const u = i / n,
      a = u * u * 1.7, // the curve bends more towards the tip
      r = 0.036 * k * (1 - 0.88 * u ** 0.8) * (0.8 + 0.2 * p.size);
    S.push([
      L * 0.62 * (1 - Math.cos(a)) * 1.1,
      L * Math.sin(a) * 0.62 + L * 0.38 * u,
      i === n ? 0 : r,
      i === n ? 0 : r,
      i === n ? 0 : r,
      0,
    ]);
  }
  S.unshift([0, -0.01 * k, 0, 0, 0, 0]);
  tube(b, S, { chain: [BONE.head], around: [5, 6, 8][q], sub: [1, 2, 2][q], coat: colour });
  b.M = M0;
}

export { cattleHead };
