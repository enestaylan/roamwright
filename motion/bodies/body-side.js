/**
 * Which hand a person's own is, and what that does to the frame their bones are posed in.
 *
 * A figure is modelled and posed one way round: its strong hand (the bones named R: the sword, the cup, the pen) is on its
 * mesh's +x, which is the body's left as it looks along +z. A right-handed person is that figure seen in a mirror: its meshes
 * are scaled by -1 across, so that all it holds, wears and does changes sides together, and no pose, act or gesture has a second
 * version. Whatever hangs under the figure's group beside the meshes (a mount, a light) is not mirrored.
 *
 * So a pose's own numbers need no thought. What comes from the world does: a side of the body measured in the world (how far a
 * walker drifts to its left, which way it turns, on which side the wind or another person is) is multiplied by `acrossOf(actor)`
 * on its way to the bones, and a place on the body (`a.lx` out to a side) on its way to the world.
 * @module
 */
import { Quaternion } from 'three';

/** Which hand is whose, and a look as its body is built, stand in `geometry/people/handedness.js` now; the names stay here for release 0.487.0 alone. */
export { LEFT_HANDED, builtLook, isRightHanded } from '../../geometry/people/handedness.js';

/**
 * The sign that takes a sideways measure of the world to the frame an actor's bones are posed in, and back: -1 for a
 * right-handed one, whose meshes are mirrored, 1 for a left-handed one.
 * @param {{rightHanded?: boolean}} a
 * @returns {number}
 */
export const acrossOf = a => (a.rightHanded ? -1 : 1);

/**
 * Whether an object hangs in a mirrored frame.
 * @param {import('three').Object3D} object - Its world matrix must be current.
 * @returns {boolean}
 */
export const isMirrored = object => object.matrixWorld.determinant() < 0;

/**
 * A turn as the other side of the mirror has it: from the world's sense of round to a mirrored body's bones, and back.
 * @param {Quaternion} turn - Changed in place.
 * @returns {Quaternion} The same `turn`.
 */
export const mirrorTurn = turn => turn.set(turn.x, -turn.y, -turn.z, turn.w);

const _parent = new Quaternion();
/**
 * Turns a joint so that it stands in the world as `turn` has it: against its parent's own turn, and in a mirrored frame
 * against the mirror too, which sees every turn about an upright or a fore-and-aft line the other way round.
 * @param {import('three').Object3D} joint
 * @param {Quaternion} turn - In the world.
 * @param {number} mirror - acrossOf its owner.
 */
export function turnInWorld(joint, turn, mirror) {
  // Three.js reads the turn of a mirrored matrix as if its x alone had been flipped, which is the turn it had before
  joint.parent.getWorldQuaternion(_parent).invert().multiply(turn);
  joint.quaternion.copy(mirror < 0 ? mirrorTurn(_parent) : _parent);
}

const _arms = [
  { arm: null, fore: null, hand: null, side: 1, left: false },
  { arm: null, fore: null, hand: null, side: 1, left: false },
];
/**
 * The arm on one side of a body as it stands, whichever hand that is: for a thing in the world with a place for each hand (a
 * pillow's two edges, a rail, another's shoulders), which a hand reaches without crossing the other.
 * @param {object} a
 * @param {number} side - -1 for the arm toward the body's own -x as it faces +z, which is its right, and 1 for the other.
 * @returns {{arm: import('three').Object3D, fore: import('three').Object3D, hand: import('three').Object3D, side: number, left: boolean}}
 *   its joints, and how it is named: `side` for an arm solver, `left` for the hands. One record to each side, written anew by the next call.
 */
export function armOn(a, side) {
  const out = _arms[side < 0 ? 0 : 1],
    left = side * acrossOf(a) < 0;
  out.arm = left ? a.armL : a.armR;
  out.fore = left ? a.foreL : a.foreR;
  out.hand = left ? a.handL : a.handR;
  out.side = left ? -1 : 1;
  out.left = left;
  return out;
}
