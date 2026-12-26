/**
 * How the skin of a forearm follows a hand that is turned over. In life the two bones of the forearm cross, so that the turn is spread from
 * the elbow to the wrist; a figure's hand turns at its wrist alone (motion/people/figure-arms.js), and the skin there would be wrung. Here half of the
 * turn is given to the forearm as its skin is drawn. No bone moves: whatever is posed, held or reached stands where it stood.
 *
 * @level matter
 * @module
 */
import { Matrix4 } from 'three';

const SHARE = 0.7, // of the sine of the hand's turn, which has no jump where the hand has gone half round: about half of any turn an arm makes
  LEAST = 0.2; // below this much of a hand's turning is about the forearm's own length nothing is said by it

/**
 * Spreads the turn of each hand over its forearm whenever the skeleton is brought up to date.
 *
 * @param {import('three').Skeleton} skeleton With its own `update` (skin-about-mesh.js).
 * @param {Array<[number, number]>} arms For each arm its forearm's bone and its hand's, by their numbers.
 * @returns {import('three').Skeleton} The same.
 */
export function spreadHandTurn(skeleton, arms) {
  const bound = arms.map(([forearm]) => skeleton.boneInverses[forearm].clone()),
    turned = new Matrix4(),
    { update } = skeleton;
  skeleton.update = function updateWithTurns() {
    for (let i = 0; i < arms.length; i++) {
      const { y, w } = this.bones[arms[i][1]].quaternion,
        sine = (2 * y * w) / Math.max(LEAST, y * y + w * w);
      this.boneInverses[arms[i][0]].multiplyMatrices(turned.makeRotationY(SHARE * sine), bound[i]);
    }
    update.call(this);
  };
  return skeleton;
}
