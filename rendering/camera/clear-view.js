/**
 * A camera placed by hand, stepped clear of what it stands in: a still taken inside a house, a rock or a tree's crown shows its inside or
 * a picture full of leaves. It moves to the nearest free place and keeps what it looked at in the middle.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createClearView } from 'roamwright/rendering/camera/clear-view.js';
 *
 * const camera = new THREE.PerspectiveCamera();
 * camera.position.set(0, 1.7, 0);
 * const inTheOak = (x, z, room) => Math.hypot(x, z) < 1 + room,
 *   clearView = createClearView({ camera, space: () => ({ id: 'wood', ground: () => 0 }), collide: inTheOak });
 * clearView(); // true: it stood in the oak, and stands beside it now
 * ```
 * @level world
 * @need a still that is not taken from inside a wall or a tree
 * @module
 */
import * as THREE from 'three';
import { clearEyeFromObstacles } from '../../runtime/visitor/place-set-down.js';

/**
 * @param {object} options
 * @param {THREE.Camera} options.camera Its place is moved, and its look kept on the same point.
 * @param {() => { id: string, ground: (x: number, z: number) => number, flyable?: boolean, waterLevel?: number }} options.space The space shown.
 * @param {(x: number, z: number, room: number) => boolean} [options.collide] Whether something solid is that near a point.
 * @param {(space: string, at: { x: number, y: number, z: number }, room: number) => boolean} [options.plantAround] Whether leaves are.
 * @param {(space: string, from: object, to: object, halfWide: number) => boolean} [options.plantInTheWay] Whether leaves stand in a line of sight.
 * @param {number} [options.eye=1.7] Metres over the ground at which one stands.
 * @param {number} [options.roofs=25] Metres over the ground above which nothing solid is looked for: over the roofs, the camera is in no house.
 * @param {number} [options.clearance=0.6] Metres it keeps from what is solid,
 * @param {number} [options.leaves=1.2] and from a tree's crown.
 * @param {number} [options.step=0.5] Metres it moves at a time,
 * @param {number} [options.farthest=40] and at most, before it rises instead.
 * @param {number} [options.sightHalfWide=0.06] Metres to each side of its line of sight in which no leaf may stand.
 * @returns {() => boolean} Steps the camera clear; answers whether it had to move.
 */
export function createClearView({
  camera,
  space,
  collide = () => false,
  plantAround = () => false,
  plantInTheWay = () => false,
  eye: standing = 1.7,
  roofs = 25,
  clearance = 0.6,
  leaves = 1.2,
  step = 0.5,
  farthest = 40,
  sightHalfWide = 0.06,
}) {
  const view = new THREE.Vector3(),
    aim = new THREE.Vector3();
  return function clearView() {
    const here = space(),
      eye = camera.position,
      low = eye.y - here.ground(eye.x, eye.z) <= roofs;
    camera.getWorldDirection(view);
    aim.copy(eye).addScaledVector(view, farthest + 10);
    const cleared = clearEyeFromObstacles({
      pose: { x: eye.x, y: eye.y, z: eye.z, yaw: Math.atan2(-view.x, -view.z), pitch: Math.asin(Math.max(-1, Math.min(1, view.y))) },
      target: { x: aim.x, y: aim.y, z: aim.z },
      flying: !low,
      allowLift: !!here.flyable,
      ground: (x, z) => here.ground(x, z),
      waterLevel: Number.isFinite(here.waterLevel) ? here.waterLevel : -Infinity,
      blocked: low ? collide : null,
      blockedEye: (x, y, z) => plantAround(here.id, { x, y, z }, leaves),
      sightBlocked: (from, to) => plantInTheWay(here.id, from, to, sightHalfWide),
      eye: standing,
      clearance,
      step,
      maxStep: farthest,
    });
    if (!cleared.changed) return false;
    eye.set(cleared.x, cleared.y, cleared.z);
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    return true;
  };
}
