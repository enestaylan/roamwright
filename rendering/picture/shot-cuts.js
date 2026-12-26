/**
 * Tells the frame on which the picture jumps to another view, for everything that follows the camera slowly and must not lag behind a
 * cut.
 *
 * ```js
 * const cuts = createShotCuts({ camera });
 * ```
 *
 * @level part
 * @need the frame on which a film cuts, so that nothing drags behind it
 * @module
 */

import * as THREE from 'three';

/**
 * A cut: the frame on which the picture changes to another view at once, as a film cuts from one shot to the next. What is
 * fitted to the view a little at a time (levels of detail, a mirror's cells) can keep still while a staged shot is held, so
 * that nothing pops in the middle of it, and be fitted afresh on a cut. A frame is a cut when the caller says so (`reset`), when
 * the camera is seen to jump (further than a few metres, turned by more than a few degrees, or on another lens), or when a
 * staged scene begins or ends.
 *
 * @param {object} options
 * @param {THREE.PerspectiveCamera} options.camera The camera watched.
 * @param {() => boolean} [options.inScene] Whether a staged scene is being shown now (a camera moved by a script, not a viewer).
 * @param {number} [options.jumpMetres=4] A move of the camera further than this between two asks is a cut.
 * @param {number} [options.jumpMetresInScene] The same within a scene (the same distance unless given).
 * @param {number} [options.turnCosine=0.965] The cosine of the turn between two asks that makes a cut (0.965 is about 15 degrees).
 * @param {number} [options.lensDegrees=3.5] A change of the lens's field of view greater than this between two asks is a cut.
 * @param {boolean} [options.turnInSceneOnly=false] A turn of the camera counts as a cut only in a scene.
 * @param {boolean} [options.lensInSceneOnly=false] A change of lens counts as a cut only in a scene.
 * @param {(name: string, work: () => void) => void} [options.on] Listens to what the page tells of itself (`createEvents().on`).
 * @param {string[]} [options.cutOn=[]] The names it tells a cut by: a scene that ends, a panel over the picture, another place.
 * @returns {{ inScene: boolean, poll: () => boolean, reset: () => void }} `inScene`: whether the last ask was in a scene;
 *   `poll()`, asked once a frame: whether this frame is a cut; `reset()`: makes the next ask a cut, wherever the camera is.
 */
export function createShotCuts({
  camera,
  inScene: sceneShown = () => false,
  jumpMetres = 4,
  jumpMetresInScene = jumpMetres,
  turnCosine = 0.965,
  lensDegrees = 3.5,
  turnInSceneOnly = false,
  lensInSceneOnly = false,
  on = null,
  cutOn = [],
}) {
  const lastPosition = new THREE.Vector3(),
    lastDirection = new THREE.Vector3(0, 0, -1),
    direction = new THREE.Vector3();
  const jumpSq = jumpMetres * jumpMetres,
    sceneJumpSq = jumpMetresInScene * jumpMetresInScene;
  let announced = true, // the first ask is a cut, so that everything is fitted before the first picture
    lastLens = camera.fov,
    inScene = false;
  const announce = () => void (announced = true);
  for (const name of cutOn) on(name, announce);

  return {
    get inScene() {
      return inScene;
    },
    poll() {
      const sceneNow = sceneShown();
      direction.set(0, 0, -1).applyQuaternion(camera.quaternion);
      // squared distances and a dot product, on the camera's own numbers: nothing is made afresh to ask this
      const dx = camera.position.x - lastPosition.x,
        dy = camera.position.y - lastPosition.y,
        dz = camera.position.z - lastPosition.z,
        movedSq = dx * dx + dy * dy + dz * dz,
        jumped = movedSq > (sceneNow ? sceneJumpSq : jumpSq),
        turned = (sceneNow || !turnInSceneOnly) && direction.dot(lastDirection) < turnCosine,
        lensChanged = (sceneNow || !lensInSceneOnly) && Math.abs(camera.fov - lastLens) > lensDegrees,
        enteredOrLeft = sceneNow !== inScene,
        cut = announced || jumped || turned || lensChanged || enteredOrLeft;
      lastPosition.copy(camera.position);
      lastDirection.copy(direction);
      lastLens = camera.fov;
      inScene = sceneNow;
      announced = false;
      return cut;
    },
    reset: announce,
  };
}
