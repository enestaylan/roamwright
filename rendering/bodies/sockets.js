/**
 * Places on a body where something is held or somebody sits: an object of its own on a bone, turned as what goes there wants it, so that a fist, a claw or a back carries what a
 * scene puts in it wherever the bone goes.
 *
 * ```js
 * import * as THREE from 'three';
 * import { addSocket } from 'roamwright/rendering/bodies/sockets.js';
 *
 * const hand = new THREE.Bone(),
 *   fist = addSocket(hand, { at: [0, -0.11, 0.035], turn: [0, -Math.PI / 2, 0], size: 0.5 });
 * fist.add(new THREE.Mesh(geometry)); // held, and turned with the hand
 * ```
 *
 * @level part
 * @need a place on a beast's body where it holds a thing or carries a rider
 * @module
 */
import * as THREE from 'three';

/**
 * Adds one to a bone.
 *
 * @param {THREE.Object3D} bone The bone it goes with.
 * @param {object} [options]
 * @param {[number, number, number]} [options.at=[0, 0, 0]] Where on it, in the bone's own frame and measure.
 * @param {[number, number, number]} [options.turn=[0, 0, 0]] How it is turned there, radians about x, y and z.
 * @param {string} [options.order='YXZ'] The order of those turns.
 * @param {number} [options.size=1] How large what goes there is drawn, against the body.
 * @returns {THREE.Object3D} The place, empty.
 */
export function addSocket(bone, { at = [0, 0, 0], turn = [0, 0, 0], order = 'YXZ', size = 1 } = {}) {
  const socket = new THREE.Object3D();
  socket.position.set(...at);
  socket.rotation.set(...turn, order);
  socket.scale.setScalar(size);
  bone.add(socket);
  return socket;
}
