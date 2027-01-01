/**
 * Brings the places of a scene up to date where something has moved, and goes past what stands still. Three.js works the place of every object out anew
 * for every picture, and with a mirror there are two pictures a frame, while of the thousands of things in a town a few dozen move. Nothing else changes:
 * an object is moved, turned, sized and hung under another as ever. One whose place is given by hand (`matrixAutoUpdate = false`) or that has an
 * `updateMatrixWorld` of its own is left to three.js, with all it holds. `createWorld` has it for its scene.
 *
 * ```js
 * settlePlaces(scene); // from now on, whenever it is drawn
 * ```
 *
 * @level world
 * @need a scene of thousands of things that stand still
 * @cost ten numbers kept of each object and compared for each picture
 * @module
 */
import { Object3D } from 'three';

const THREES_OWN = Object3D.prototype.updateMatrixWorld,
  { fround } = Math,
  WAS = Symbol('where it was'), // ten numbers: its place, its turn and its size, when what hangs under it was last told of them
  UNDER = Symbol('what it hung under');

const isThrees = object => object.updateMatrixWorld === THREES_OWN && object.matrixAutoUpdate && object.matrixWorldAutoUpdate;

function settle(object, isCarried) {
  const { position, quaternion, scale, parent, children } = object;
  let was = object[WAS],
    hasMoved = isCarried || object.matrixWorldNeedsUpdate || object[UNDER] !== parent;
  if (!was) {
    was = object[WAS] = new Float32Array(10);
    hasMoved = true;
  }
  if (
    hasMoved ||
    was[0] !== fround(position.x) ||
    was[1] !== fround(position.y) ||
    was[2] !== fround(position.z) ||
    was[3] !== fround(quaternion.x) ||
    was[4] !== fround(quaternion.y) ||
    was[5] !== fround(quaternion.z) ||
    was[6] !== fround(quaternion.w) ||
    was[7] !== fround(scale.x) ||
    was[8] !== fround(scale.y) ||
    was[9] !== fround(scale.z)
  ) {
    position.toArray(was);
    quaternion.toArray(was, 3);
    scale.toArray(was, 7);
    object[UNDER] = parent;
    object.updateMatrix();
    if (parent) object.matrixWorld.multiplyMatrices(parent.matrixWorld, object.matrix);
    else object.matrixWorld.copy(object.matrix);
    object.matrixWorldNeedsUpdate = false;
    hasMoved = true;
  }
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (isThrees(child)) settle(child, hasMoved);
    else child.updateMatrixWorld(hasMoved);
  }
}

/**
 * @param {import('three').Scene} scene Its own `updateMatrixWorld` is replaced.
 * @returns {() => void} Gives three.js's own back.
 */
export function settlePlaces(scene) {
  scene.updateMatrixWorld = isMoved => settle(scene, Boolean(isMoved));
  return () => delete scene.updateMatrixWorld;
}
