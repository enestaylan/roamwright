/**
 * How a neck turns between the shoulders and the head it carries. The skull does the first half of every turn on the two bones it
 * rests on and the seven below them share the rest, so the neck has a bone of its own (`NECK`, figure-bones.js) that goes half of
 * whatever way the head goes from the chest, about a place inside the neck: who poses a figure turns its head alone. What of the skin
 * follows which of the three is geometry/people/neck-follow.js's to say.
 *
 * ```js
 * const neck = neckBetween(new THREE.Matrix4(), new THREE.Matrix4().makeRotationY(0.6), new THREE.Matrix4());
 * ```
 *
 * @level part
 * @need a neck that turns with the head without a crease in the throat
 * @module
 */
import * as THREE from 'three';
import { CHEST_AT, HEAD_JOINT, NECK_MIDDLE } from '../../geometry/bodies/figure-bones.js';

const WAY = 0.5, // how much of the head's turn the middle of the neck has taken,
  DRAWN = 0.013, // and how far forward it goes besides as the head is bowed, metres at a right angle: the skin of the nape is drawn straight from the skull to the
  //   shoulders then, where bones alone would leave it standing out in a hump
  AT_REST = new THREE.Vector3(NECK_MIDDLE[0], NECK_MIDDLE[1] - CHEST_AT, NECK_MIDDLE[2]), // of the chest
  FROM_HEAD = new THREE.Vector3(...NECK_MIDDLE.map((v, k) => v - HEAD_JOINT[k])),
  UNTURNED = new THREE.Quaternion(),
  [_chestTurn, _headTurn, _against] = Array.from({ length: 3 }, () => new THREE.Quaternion()),
  [_chestSize, _headSize, _place, _carried, _up] = Array.from({ length: 5 }, () => new THREE.Vector3());

// How far a head turned so against its chest draws the middle of the neck forward, metres.
const drawn = turn => DRAWN * Math.max(0, _up.set(0, 1, 0).applyQuaternion(turn).z);

/** The bone of a neck, which hangs from the chest beside the head's and is placed by it. */
export class NeckBone extends THREE.Bone {
  /** @param {THREE.Bone} head The head's bone, hung from the same chest. */
  constructor(head) {
    super();
    this.head = head;
  }

  /** Goes half the way the head has gone, whenever the figure's bones are placed. */
  updateMatrix() {
    const { head } = this;
    this.quaternion.slerpQuaternions(UNTURNED, head.quaternion, WAY);
    this.scale.copy(head.scale).addScalar(1).multiplyScalar(WAY);
    this.position.copy(FROM_HEAD).multiply(head.scale).applyQuaternion(head.quaternion).add(head.position).lerp(AT_REST, WAY);
    this.position.z += drawn(head.quaternion);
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
 * The same for a body whose bones are written as matrices, each from where a point is modelled to where it goes: the neck's.
 * @param {THREE.Matrix4} chest
 * @param {THREE.Matrix4} head
 * @param {THREE.Matrix4} out Written.
 * @returns {THREE.Matrix4} `out`.
 */
export function neckBetween(chest, head, out) {
  chest.decompose(_place, _chestTurn, _chestSize);
  head.decompose(_place, _headTurn, _headSize);
  _carried.fromArray(NECK_MIDDLE).applyMatrix4(head);
  _place.fromArray(NECK_MIDDLE).applyMatrix4(chest).lerp(_carried, WAY);
  const forward = drawn(_against.copy(_chestTurn).invert().multiply(_headTurn)) * _chestSize.z;
  _place.add(_carried.set(0, 0, forward).applyQuaternion(_chestTurn));
  out.makeRotationFromQuaternion(_chestTurn.slerp(_headTurn, WAY)).scale(_chestSize.lerp(_headSize, WAY));
  // so that the middle of the neck comes to stand midway between where the chest and where the head would take it
  _carried.fromArray(NECK_MIDDLE).applyMatrix4(out);
  return out.setPosition(_place.sub(_carried));
}
