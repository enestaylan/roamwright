/**
 * Which leg each point of a four-legged skin goes with, and how far: what lets a beast cast in one piece move its legs one by one again
 * (rendering/bodies/pose-legs.js). Worker-safe.
 *
 * ```js
 * const dog = buildCanineAtOnce({ breed: 'hound', h: 0.6 }, material);
 * markLegs(dog.hi.geometry); // now has `aLeg`
 * ```
 *
 * @level matter
 * @need a herd drawn as copies of one mesh whose legs still move one by one
 * @module
 */
import { BufferAttribute } from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { LEGS } from './quadruped-rig.js';

const UPPER = 0.6; // of its upper bone, how much counts: that bone's flesh lies on the trunk

/**
 * Gives a skin the attribute `aLeg`: the number of a leg, 0 to 3, and 4 times how far the point goes with it, 0 to 255.
 * @param {import('three').BufferGeometry} skin Bound to a skeleton of motion/animals/quadruped-rig.js.
 * @returns {import('three').BufferGeometry} The same.
 */
export function markLegs(skin) {
  const { skinIndex, skinWeight } = skin.attributes,
    { array: bones } = skinIndex,
    { array: weights } = skinWeight,
    out = new Uint16Array(skinIndex.count),
    shares = [0, 0, 0, 0];
  for (let i = 0; i < out.length; i++) {
    shares[0] = shares[1] = shares[2] = shares[3] = 0;
    let whole = 0;
    for (let j = i * 4; j < i * 4 + 4; j++) {
      const weight = weights[j],
        along = bones[j] - LEGS[0]; // the bones of the four legs follow one another, four to each
      whole += weight;
      if (along >= 0 && along < 16) shares[along >> 2] += along & 3 ? weight : UPPER * weight;
    }
    let own = 0;
    for (let leg = 1; leg < 4; leg++) if (shares[leg] > shares[own]) own = leg;
    out[i] = own + 4 * Math.round(255 * sstep(0.05, UPPER, shares[own] / (whole || 1)));
  }
  return skin.setAttribute('aLeg', new BufferAttribute(out, 1));
}
