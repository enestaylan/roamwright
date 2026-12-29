/**
 * The ground rent by cracks running out from a point (`groundCrackArrays`): each crack a walk outward that wanders and now and
 * then forks, laid on the ground as a dark gash between two pale, lifted lips. Along each vertex run its metres from the point
 * and its place across the crack (0 in the gash, 1 at a lip), so the material can draw the crack only as far as it has split and
 * glow in its gash. Worker-safe.
 *
 * ```js
 * const cracks = groundCrackArrays({ centre: { x: 4, z: 2 }, ground: groundAt, random: mulberry32(3), reach: [4, 9] });
 * ```
 *
 * @level part
 * @need the ground cracked open round a blow, an impact or an earthquake
 * @module
 */

import { lerp, TAU } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';

/** Default shape of a rent in the ground: how many cracks run out, how far, and the colours of its crust and gash. */
export const GROUND_CRACK_SHAPE = Object.freeze({
  cracks: 16, // cracks running out from the point
  step: 0.7, // metres to a piece of a crack
  reach: Object.freeze([12, 34]), // metres the shortest and longest crack runs
  lip: Object.freeze([0.42, 0.32, 0.2]), // linear RGB: the broken crust, faded into the ground round it
  gash: Object.freeze([0.05, 0.04, 0.03]), // linear RGB: the dark of the gash
});

/**
 * Lay the vertices of cracks running out from `centre` on the ground.
 *
 * @param {object} [options]
 * @param {{ x: number, z: number }} [options.centre={ x: 0, z: 0 }] - The point the cracks run out from, in metres.
 * @param {(x: number, z: number) => number} [options.ground=() => 0] - The ground's height at a point, in metres.
 * @param {() => number} [options.random=mulberry32(1)] - The random source the walks draw from.
 * @param {number} [options.cracks=GROUND_CRACK_SHAPE.cracks] - How many cracks run out.
 * @param {number} [options.step=GROUND_CRACK_SHAPE.step] - Metres to a piece of a crack.
 * @param {[number, number]} [options.reach=GROUND_CRACK_SHAPE.reach] - Metres the shortest and longest crack runs.
 * @param {number[]} [options.lip=GROUND_CRACK_SHAPE.lip] - Linear RGB of the broken crust.
 * @param {number[]} [options.gash=GROUND_CRACK_SHAPE.gash] - Linear RGB of the gash.
 * @returns {{ position: Float32Array, color: Float32Array, crack: Float32Array }} Three vertices a triangle (`position` and
 *   `color` with three numbers each, `crack` with two), wound to face up.
 */
export function groundCrackArrays({
  centre = { x: 0, z: 0 },
  ground = () => 0,
  random = mulberry32(1),
  cracks = GROUND_CRACK_SHAPE.cracks,
  step = GROUND_CRACK_SHAPE.step,
  reach = GROUND_CRACK_SHAPE.reach,
  lip = GROUND_CRACK_SHAPE.lip,
  gash = GROUND_CRACK_SHAPE.gash,
} = {}) {
  const pos = [],
    col = [],
    crack = [],
    walk = (x, z, a, from, run, wide) => {
      for (let d = 0; d < run; d += step) {
        a += (random() - 0.5) * 0.7;
        const nx = x + Math.cos(a) * step,
          nz = z + Math.sin(a) * step,
          w0 = wide * (1 - d / run) + 0.02,
          w1 = wide * (1 - (d + step) / run) + 0.02;
        piece(x, z, nx, nz, from + d, from + d + step, w0, w1);
        if (random() < 0.06 && run - d > 4)
          walk(nx, nz, a + (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.5), from + d, (run - d) * 0.6, w1 * 0.7);
        x = nx;
        z = nz;
      }
    },
    piece = (ax, az, bx, bz, depthA, depthB, wideA, wideB) => {
      const len = Math.hypot(bx - ax, bz - az) || 1,
        sx = -(bz - az) / len,
        sz = (bx - ax) / len,
        // across a cross-section: lip, gash, gash, lip; the lips stand a little proud where the crust heaved
        at = (x, z, w, d) =>
          [-1, -0.3, 0.3, 1].map(k => {
            const px = x + sx * w * k * 1.6,
              pz = z + sz * w * k * 1.6;
            return [px, ground(px, pz) + (Math.abs(k) === 1 ? 0.06 : 0.03) + w * 0.15, pz, d, Math.abs(k) === 1 ? 1 : 0];
          }),
        A = at(ax, az, wideA, depthA),
        B = at(bx, bz, wideB, depthB);
      for (let s = 0; s < 3; s++)
        for (const p of [A[s], B[s + 1], B[s], A[s], A[s + 1], B[s + 1]]) {
          // wound to face up
          pos.push(p[0], p[1], p[2]);
          col.push(...(p[4] ? lip : gash));
          crack.push(p[3], p[4]);
        }
    };
  for (let k = 0; k < cracks; k++) {
    const a = (k / cracks) * TAU + (random() - 0.5) * 0.3,
      r = 3 + random();
    walk(centre.x + Math.cos(a) * r, centre.z + Math.sin(a) * r, a, 0, lerp(reach[0], reach[1], random() ** 1.5), 0.07 + random() * 0.07);
  }
  return { position: new Float32Array(pos), color: new Float32Array(col), crack: new Float32Array(crack) };
}
