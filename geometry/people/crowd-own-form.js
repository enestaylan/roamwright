/**
 * One's own face and girth (crowd-own.js) on points that are made for them alone, as the near head of one of a crowd is (crowd-head.js): what the
 * crowd's vertex shader does to the body all of a look share (rendering/people/crowd-own-shader.js, OWN_BODY), measure for measure, so that the head
 * one has near by is the head one had from afar. A change to either is made in both.
 *
 * @level part
 * @module
 */

import { sstep } from '../../math/numbers/scalar.js';
import { HEAD, NECK } from '../bodies/figure-bones.js';
import { crowdJoint } from './crowd-weld.js';

const FULL = 255; // a bone's whole share

const bump = (at, middle, reach) => Math.exp(-at.reduce((sum, v, k) => sum + ((v - middle[k]) / reach[k]) ** 2, 0));
const hill = (v, middle, reach) => Math.exp(-(((v - middle) / reach) ** 2));

/**
 * Where a point of the head lies in one's own.
 *
 * @param {number[]} made The point as it was made: metres, in the figure as it is modelled.
 * @param {import('./crowd-own.js').OwnShape} own
 * @param {boolean} [isHair=false] Whether it is a point of the hair.
 * @returns {number[]} The same point bent.
 */
export function ofHead(made, { face, girth, hair }, isHair = false) {
  const [across, long, jaw, noseOut, noseBroad, brow] = face,
    [x, y, z] = made,
    side = Math.sign(x),
    front = sstep(-0.03, 0.05, z),
    low = Math.min(1.665 - y, 0.12),
    nose = bump(made, [0, 1.634, 0.112], [0.02, 0.03, 0.026]),
    out = [
      x *
        (1 +
          0.055 * across +
          front * (0.11 * jaw * sstep(1.635, 1.565, y) + 0.06 * girth * bump(made, [side * 0.05, 1.605, 0.06], [0.04, 0.04, 0.04]))) *
        (1 + 0.28 * noseBroad * nose),
      y - 0.11 * long * (low > 0 ? low : 0.45 * low),
      z +
        0.0075 * noseOut * nose +
        0.004 * brow * bump(made, [side * 0.026, 1.684, 0.085], [0.03, 0.014, 0.03]) +
        0.006 * jaw * bump(made, [0, 1.56, 0.085], [0.03, 0.025, 0.04]),
    ];
  if (!isHair) return out;
  const full = 0.09 * hair * sstep(0.075, 0.035, z) * sstep(1.5, 1.6, y);
  return out.map((v, k) => v + (v - (k === 1 ? 1.69 : 0)) * full);
}

/**
 * Bends the points of a head, of the neck and of the breast under it into one's own.
 *
 * @param {{ position: Float32Array, skinIndex: ArrayLike<number>, skinWeight: ArrayLike<number> }} points As flesh-mesh.js lays them out, in the
 *   figure as it is modelled; moved in place.
 * @param {import('./crowd-own.js').OwnShape} own
 * @param {boolean} [isHair=false] Whether it is hair, which is fuller on one than on another.
 */
export function bendToOwn({ position, skinIndex, skinWeight }, own, isHair = false) {
  const broad = 0.011 * own.girth + 0.013 * own.breadth;
  for (let i = 0; i < position.length / 3; i++) {
    let head = 0;
    for (let k = i * 4; k < i * 4 + 4; k++)
      if (skinWeight[k] && crowdJoint(skinIndex[k]) === HEAD) head += skinWeight[k] / (skinIndex[k] === NECK ? 2 * FULL : FULL);
    head = Math.min(1, head);
    let at = [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]];
    if (head) at = ofHead(at, own, isHair).map((v, k) => at[k] + (v - at[k]) * head);
    const trunk = 1 - head;
    if (trunk) {
      const [belly, hips, chest] = [hill(at[1], 1.07, 0.17), hill(at[1], 0.88, 0.16), hill(at[1], 1.34, 0.13)];
      at[0] +=
        trunk * at[0] * own.girth * (0.09 * belly + 0.06 * hips + 0.02 * chest) +
        trunk * Math.sign(at[0]) * broad * chest * Math.min(1, Math.abs(at[0]) / 0.16);
      at[2] += trunk * at[2] * own.girth * ((at[2] > 0 ? 0.2 : 0.07) * belly + 0.08 * hips + 0.08 * chest);
    }
    position.set(at, i * 3);
  }
}
