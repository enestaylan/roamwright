/**
 * A bat's wings folded on the back of a four-legged body: the upper arm down its flank, the forearm up again to a clawed knuckle over the shoulder, the
 * long fingers down behind it to the rump, and the leather hanging in pleats between them. They move with the chest.
 *
 * @level part
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { BONE } from '../../motion/animals/quadruped-rig.js';
import { membrane } from './membrane.js';
import { sweepTube } from '../shapes/swept-tube.js';

const SKIN = 0.95, // the coat tag of bare skin
  SIDES = [3, 5, 7],
  CUTS = [2, 5, 9];

/**
 * @param {import('../builder/builder.js').GB} builder The beast being built, its frame in withers heights.
 * @param {object} landmarks Its landmarks.
 * @param {number[]} leather Their colour, linear.
 * @param {number} detail The detail.
 */
function foldedWings(builder, landmarks, leather, detail) {
  const { fore, hind, sx } = landmarks,
    pale = leather.map(v => 1.7 * v),
    tag = builder.tv,
    ease = (p, r, t) => p.map((v, i) => v + (r[i] - v) * t);
  builder.tv = SKIN;
  builder.bone = BONE.chest;
  for (const side of [1, -1]) {
    const at = ([x, y, z]) => [side * x, y, z],
      root = at([0.09, 0.93, fore - 0.1]),
      elbow = at([sx + 0.07, 0.66, hind + 0.16]),
      knuckle = at([sx + 0.05, 1.09, fore - 0.03]),
      tips = [
        [sx + 0.08, 0.6, hind - 0.17],
        [sx + 0.045, 0.5, hind - 0.13],
        [sx - 0.0, 0.53, hind - 0.04],
        [sx - 0.03, 0.62, hind + 0.14],
      ].map(at),
      tube = (points, radii, color) =>
        sweepTube(builder, points, { sides: SIDES[detail], color, spline: { rings: detail + 1, radii, bone: builder.bone, caps: [0, 1] } });
    tube([root, ease(root, elbow, 0.5).map((v, i) => v + (i ? 0 : 0.02 * side)), elbow], [0.03, 0.026, 0.017], leather);
    tube([elbow, ease(elbow, knuckle, 0.35), knuckle], [0.019, 0.019, 0.015], leather);
    if (detail)
      tube([knuckle, at([sx + 0.055, 1.13, fore]), at([sx + 0.05, 1.135, fore + 0.035])], [0.013, 0.009, 0.001], [0.02, 0.016, 0.014]);
    const n = CUTS[detail],
      bowed = k => t => {
        const p = ease(knuckle, tips[k], t);
        p[0] += side * 0.045 * Math.sin(Math.PI * t) * (1 - 0.25 * k);
        p[2] -= 0.05 * Math.sin(Math.PI * t);
        return p;
      };
    for (let k = 0; k < 3; k++) tube([0, 0.35, 0.7, 1].map(bowed(k)), [0.012, 0.0095, 0.007, 0.003], leather);
    // each sheet sags inwards between two fingers, and is cut in a scallop along its foot
    for (let k = 0; k < 3; k++) {
      const rows = [];
      for (let i = 0; i <= n; i++) {
        const t = clamp(i / n, 0.02, 1),
          row = [];
        for (let j = 0; j <= n; j++) {
          const u = j / n,
            sag = Math.sin(Math.PI * u),
            reach = t * (1 - 0.13 * sag),
            p = ease(bowed(k)(reach), bowed(k + 1)(reach), u);
          p[0] -= side * 0.035 * sag * t;
          row.push(p);
        }
        rows.push(row);
      }
      membrane(builder, rows, leather, pale, {
        bone: builder.bone,
        tint: (i, j) => 0.8 + 0.35 * Math.abs(Math.sin((j / n) * Math.PI * 2 + i)),
      });
    }
    // and from the arm to the flank
    membrane(
      builder,
      [
        [root, ease(root, tips[3], 0.5), tips[3]],
        [elbow, ease(elbow, tips[3], 0.5), tips[3]],
        [knuckle, bowed(3)(0.5), tips[3]],
      ],
      leather,
      pale,
      { bone: builder.bone },
    );
  }
  builder.tv = tag;
}

export { foldedWings };
