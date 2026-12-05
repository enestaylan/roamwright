/**
 * Articulated giant spider gait-moment geometry builder for stepped crawler packs (`createCrawlerPack`,
 * `createGiantSpiderPack`): builds each still phase of an alternating four-leg tetrapod gait with cephalothorax,
 * banded abdomen, fangs, four eyes, and eight three-segment legs. Worker-safe.
 * @module
 */

import { dim } from '../math/color.js';
import { GB } from './builder.js';
import { C, TRS, plainUnitShapes, stick } from './primitives.js';

/**
 * Default giant spider colours (sRGB hex or linear RGB `[r, g, b]`): dusty brown hide, paler dorsal blaze and leg
 * bands, and dark eyes.
 */
export const GIANT_SPIDER_LOOK = Object.freeze({
  hide: 0x4a3c2e,
  band: 0x8a7458,
  eye: 0x060606,
});

/**
 * Default giant spider gait proportions (metres and radians): `legs` rows are `[angleFromForward, reach, hipZ]`.
 */
export const GIANT_SPIDER_GAIT = Object.freeze({
  moments: 8,
  stride: 0.9,
  hipY: 0.52,
  kneeUp: 0.5,
  lift: 0.18,
  legs: Object.freeze([
    Object.freeze([0.42, 1.25, 0.2]),
    Object.freeze([1.05, 1.08, 0.1]),
    Object.freeze([1.75, 1.0, 0.0]),
    Object.freeze([2.45, 1.15, -0.1]),
  ]),
});

const resolveColor = col => (Array.isArray(col) ? col : C(col));

/**
 * Builds one still moment of a giant spider's alternating tetrapod gait at cycle phase `u` (`0` to `1`), facing +z with
 * grounded feet at `y = 0`.
 *
 * @param {number} u Gait cycle phase in `[0, 1)`.
 * @param {object} [options]
 * @param {object} [options.shapes=plainUnitShapes()] Unit shapes library providing `sph`.
 * @param {{ hide?: number | number[], band?: number | number[], eye?: number | number[] }} [options.look=GIANT_SPIDER_LOOK] Hide, band and eye colours (sRGB hex or linear RGB).
 * @param {typeof GIANT_SPIDER_GAIT} [options.gait=GIANT_SPIDER_GAIT] Stride, hip height, leg geometry and lift parameters.
 * @returns {import('three').BufferGeometry}
 */
export function giantSpiderMoment(u, { shapes = plainUnitShapes(), look = GIANT_SPIDER_LOOK, gait = GIANT_SPIDER_GAIT } = {}) {
  const b = new GB(),
    hide = resolveColor(look.hide ?? GIANT_SPIDER_LOOK.hide),
    band = resolveColor(look.band ?? GIANT_SPIDER_LOOK.band),
    eye = resolveColor(look.eye ?? GIANT_SPIDER_LOOK.eye),
    hipY = gait.hipY ?? GIANT_SPIDER_GAIT.hipY,
    stride = gait.stride ?? GIANT_SPIDER_GAIT.stride,
    kneeUp = gait.kneeUp ?? GIANT_SPIDER_GAIT.kneeUp,
    lift = gait.lift ?? GIANT_SPIDER_GAIT.lift,
    legs = gait.legs ?? GIANT_SPIDER_GAIT.legs,
    bob = 0.03 * Math.cos(u * Math.PI * 4); // body dips each time an alternating set of legs lands
  b.add(shapes.sph, hide, TRS(0, hipY + bob, 0.12, 0.42, 0.26, 0.5));
  b.add(shapes.sph, dim(hide, 0.85), TRS(0, hipY + 0.1 + bob, -0.5, 0.6, 0.5, 0.82, -0.25));
  b.add(shapes.sph, band, TRS(0, hipY + 0.31 + bob, -0.48, 0.3, 0.06, 0.5, -0.25));
  for (const s of [-1, 1]) {
    stick(b, [s * 0.06, hipY - 0.02 + bob, 0.34], [s * 0.05, hipY - 0.2 + bob, 0.42], 0.06, dim(hide, 0.7));
    b.add(shapes.sph, eye, TRS(s * 0.05, hipY + 0.1 + bob, 0.34, 0.05, 0.05, 0.05));
    b.add(shapes.sph, eye, TRS(s * 0.11, hipY + 0.08 + bob, 0.3, 0.04, 0.04, 0.04));
  }
  for (let k = 0; k < 8; k++) {
    const side = k < 4 ? 1 : -1,
      [angle, reach, along] = legs[k % 4],
      first = (k % 2 === 0) === side > 0, // alternating tetrapod sets: left 1,3 with right 2,4
      t = (u + (first ? 0 : 0.5)) % 1,
      stance = t < 0.5,
      swing = stance ? 0 : Math.sin(((t - 0.5) / 0.5) * Math.PI),
      slide = (stance ? 0.5 - t / 0.5 : -0.5 + (t - 0.5) / 0.5) * stride * 0.5,
      hip = [side * 0.13, hipY + bob, along],
      foot = [side * Math.sin(angle) * reach, lift * swing, Math.cos(angle) * reach + slide],
      knee = [hip[0] + (foot[0] - hip[0]) * 0.42, Math.max(hip[1], foot[1]) + kneeUp - 0.1 * swing, hip[2] + (foot[2] - hip[2]) * 0.42],
      ankle = [foot[0] * 0.92 + hip[0] * 0.08, foot[1] + 0.16, foot[2] * 0.92 + hip[2] * 0.08];
    stick(b, hip, knee, 0.075, hide);
    stick(b, knee, ankle, 0.055, band);
    stick(b, ankle, foot, 0.035, hide);
  }
  return b.build();
}

/**
 * Builds an array of `moments` evenly spaced gait geometries for a giant spider.
 *
 * @param {object} [options] Forwarded to {@link giantSpiderMoment}, plus `moments` count.
 * @param {number} [options.moments=8] Number of gait phases to bake.
 * @returns {import('three').BufferGeometry[]}
 */
export function giantSpiderMoments(options = {}) {
  const count = options.moments ?? options.gait?.moments ?? GIANT_SPIDER_GAIT.moments;
  return Array.from({ length: count }, (_, i) => giantSpiderMoment(i / count, options));
}
