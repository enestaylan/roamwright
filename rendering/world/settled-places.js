/**
 * Brings the places of a scene up to date where something has moved, and goes past what stands still. Three.js works the place of every object out anew
 * for every picture, and with a mirror there are two pictures a frame, while of the thousands of things in a town a few dozen move. Nothing else changes:
 * an object is moved, turned, sized and hung under another as ever, or has its `matrix` written by hand (`matrixAutoUpdate = false`). One that has an
 * `updateMatrixWorld` of its own is left to it, with all it holds. `createWorld` has it for its scene.
 *
 * ```js
 * settlePlaces(scene); // from now on, whenever it is drawn
 * ```
 *
 * @level world
 * @need a scene of thousands of things that stand still
 * @cost ten or sixteen numbers kept of each object and compared for each picture
 * @module
 */
import { Object3D } from 'three';

const THREES_OWN = Object3D.prototype.updateMatrixWorld,
  { fround } = Math,
  WAS = Symbol('where it was'), // ten numbers: its place, its turn and its size, when what hangs under it was last told of them
  WRITTEN = Symbol('its matrix'), // or the sixteen of a matrix that is written by hand
  UNDER = Symbol('what it hung under');

const isThrees = object => object.updateMatrixWorld === THREES_OWN && object.matrixWorldAutoUpdate;

function place(object) {
  const { parent, matrix, matrixWorld } = object;
  object[UNDER] = parent;
  if (parent) matrixWorld.multiplyMatrices(parent.matrixWorld, matrix);
  else matrixWorld.copy(matrix);
  object.matrixWorldNeedsUpdate = false;
}

// Whether one whose matrix is written by hand had to be placed anew.
function settleWritten(object, isCarried) {
  const { elements } = object.matrix;
  let was = object[WRITTEN],
    hasMoved = isCarried || object.matrixWorldNeedsUpdate || object[UNDER] !== object.parent;
  if (!was) {
    was = object[WRITTEN] = new Float64Array(16);
    hasMoved = true;
  }
  for (let i = 0; i < 16 && !hasMoved; i++) hasMoved = was[i] !== elements[i];
  if (!hasMoved) return false;
  was.set(elements);
  place(object);
  return true;
}

// The same of one that three.js makes the matrix of.
function settleMade(object, isCarried) {
  const { position, quaternion, scale, parent } = object;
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
    object.updateMatrix();
    place(object);
    hasMoved = true;
  }
  return hasMoved;
}

function settle(object, isCarried) {
  const { children } = object,
    hasMoved = object.matrixAutoUpdate ? settleMade(object, isCarried) : settleWritten(object, isCarried);
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (isThrees(child)) settle(child, hasMoved);
    else child.updateMatrixWorld(true); // (as three.js has it under a scene that is not written by hand)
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
