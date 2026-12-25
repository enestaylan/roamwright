/**
 * How the further arms of somebody with more than two go (geometry/people/more-arms.js): each does what the first arm of the other side does, less
 * far and further out from the body. In a stride it then swings against the arm above it, and in a gesture the lower pair answers the upper one. Who
 * poses a figure turns its first two arms alone.
 *
 * ```js
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 * import { FollowingBone, armOut } from 'roamwright/motion/bodies/arm-follow.js';
 *
 * const { figure } = createPerson({ garb: 'tunic' }, { detail: 1 }),
 *   shoulder = figure.armL.parent;
 * const further = shoulder.add(new FollowingBone(figure.armL)); // what hangs from it goes as the left arm does, on the other side
 * const lean = armOut(0); // radians out from the body, where its shoulder is a further arm's
 * ```
 *
 * @level part
 * @need a further arm that goes as the first two do
 * @module
 */
import * as THREE from 'three';

/** How much of the way the first arm has turned a further one goes. */
export const SHARE = 0.6;
const OUT = 0.24, // how far out from the body a further arm hangs, radians, and how much further the pair under it
  OUT_MORE = 0.1,
  UNTURNED = new THREE.Quaternion();

/** A bone of a further arm. */
export class FollowingBone extends THREE.Bone {
  /**
   * @param {THREE.Bone} first The bone of the first pair it follows.
   * @param {object} [how]
   * @param {boolean} [how.mirrored=true] Whether that one is on the other side of the body.
   */
  constructor(first, { mirrored = true } = {}) {
    super();
    this.first = first;
    this.way = mirrored ? -1 : 1;
    /** How much of the first arm's way it goes: 0 leaves the bone to whoever turns it. */
    this.share = SHARE;
  }

  /** Goes its share of the way the first arm's bone has gone, whenever the figure's bones are placed. */
  updateMatrix() {
    if (this.share) {
      const { x, y, z, w } = this.first.quaternion;
      this.quaternion.set(x, this.way * y, this.way * z, w).slerp(UNTURNED, 1 - this.share);
      this.scale.copy(this.first.scale);
    }
    super.updateMatrix();
  }

  /**
   * A walk of its own, by which whoever asks only what was moved by hand (world-matrices.js) knows to ask this bone every time.
   * @param {boolean} [force=false] Whether what it hangs from was moved.
   */
  updateMatrixWorld(force) {
    super.updateMatrixWorld(force);
  }
}

/**
 * How far out from the body a further arm hangs, by its shoulder.
 * @param {number} place Its place among them: the left one of a pair before the right one.
 * @returns {number} Radians about the way the figure faces, toward +x.
 */
export const armOut = place => (place % 2 ? 1 : -1) * (OUT + OUT_MORE * (place >> 1));
