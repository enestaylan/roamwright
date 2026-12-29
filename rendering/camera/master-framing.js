/**
 * How a scripted shot is framed beyond its keys: the slow sway of the one who holds the camera, the lens a key does not name, the
 * heights lens and aim keep over the ground, and room over a head seen close. The live shots (scene-shots.js) and their
 * forecast (shot-sight-moments.js) both go by these, so what is foretold is what is seen. Metres, degrees and seconds.
 *
 * ```js
 * const lens = { x: 0, y: 0.2, z: 6 },
 *   aim = { x: 0, y: 1.4, z: 0 };
 * swayMaster(lens, seconds);
 * keepOverGround(lens, aim, { lens: 1.45, aim: 0.9 }, groundAt);
 * ```
 *
 * @level world
 * @need a film's camera that sways a little and never dips into the ground
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { actorHeadTop } from './scene-coverage.js';
import { ensureHeadroom } from './stage-framing.js';

/** A shot whose camera stands nearer its aim than this is a close one. */
export const MASTER_HEADROOM_NEAR = 6.2;
const MASTER_AIM_RADIUS = 1.3,
  LENS_FLOOR = 1.45,
  AIM_FLOOR = 0.9,
  LOW_FLOOR = 0.4,
  FAR_UNDER = 12; // an aim further under the ground than this is meant so (down a shaft, off a cliff)

/**
 * Moves a camera's place by the slow sway of the one who holds it.
 * @param {{ x: number, y: number }} place - The camera's place, metres, changed in place.
 * @param {number} seconds - The second of the scene.
 */
export function swayMaster(place, seconds) {
  place.x += Math.sin(seconds * 0.31) * 0.16;
  place.y += Math.sin(seconds * 0.23 + 1) * 0.1;
}

/**
 * How much narrower than the visitor's own field of view a shot's is: as its key says, else by a lens that breathes.
 * @param {number} baseFov - The visitor's upright field of view, degrees.
 * @param {number | null | undefined} keyLens - The one the shot's key names, degrees; none when it leaves the lens free.
 * @param {number} seconds - The second of the scene.
 * @returns {number} Degrees to take off `baseFov`.
 */
export function masterLongLens(baseFov, keyLens, seconds) {
  return keyLens ? baseFov - keyLens : (11 + 2.5 * Math.sin(seconds * 0.19)) * sstep(0, 3.5, seconds);
}

/**
 * The least heights over the ground of a shot's lens and of its aim; NaN where the scene leaves them free.
 * @param {object} scene - The scene (`lensFloor`, `aimFloor`).
 * @param {object} space - Its space (`lowLens`).
 * @param {boolean} low - Whether the shot is marked a low one.
 * @returns {{ lens: number, aim: number }}
 */
export function masterFloors(scene, space, low) {
  return {
    lens: !space?.lowLens || scene.lensFloor !== undefined ? (scene.lensFloor ?? (low ? LOW_FLOOR : LENS_FLOOR)) : NaN,
    aim: !space?.lowLens || scene.aimFloor !== undefined ? (scene.aimFloor ?? (low ? LOW_FLOOR : AIM_FLOOR)) : NaN,
  };
}

/**
 * Raises a camera's place and its aim to their least heights over the ground.
 * @param {{ x: number, y: number, z: number }} place - The camera's place, changed in place.
 * @param {{ x: number, y: number, z: number }} aim - What it looks at, changed in place.
 * @param {{ lens: number, aim: number }} floors - Their `masterFloors`, metres.
 * @param {(x: number, z: number) => number} ground - The ground's height.
 */
export function keepOverGround(place, aim, floors, ground) {
  if (floors.lens === floors.lens) place.y = Math.max(place.y, ground(place.x, place.z) + floors.lens);
  if (floors.aim !== floors.aim) return;
  const least = ground(aim.x, aim.z) + floors.aim;
  if (aim.y < least && aim.y > least - FAR_UNDER) aim.y = least;
}

/**
 * Lifts what a close master shot on a narrowed lens is aimed at, when it would crop the top of the head of whoever stands there.
 * @param {import('three').Vector3} place - The camera's place.
 * @param {import('three').Vector3} aim - What it looks at; its `y` is changed in place.
 * @param {number} fov - The upright field of view, degrees.
 * @param {object[]} actorList - The cast.
 * @param {object} [options]
 * @param {(actor: object) => number} [options.headTopOf] - The height of somebody's crown.
 * @param {string[]} [options.skipKinds=['dragon', 'raven']] - Kinds of the cast whose heads may leave the picture.
 */
export function protectMasterHeadroom(place, aim, fov, actorList, { headTopOf = actorHeadTop, skipKinds = ['dragon', 'raven'] } = {}) {
  if (place.distanceTo(aim) > MASTER_HEADROOM_NEAR) return;
  let highestTop = -Infinity;
  for (let i = 0; i < actorList.length; i++) {
    const actor = actorList[i];
    if (!actor.active || !actor.inScene || skipKinds.includes(actor.kind)) continue;
    if (Math.hypot(actor.x - aim.x, actor.z - aim.z) > MASTER_AIM_RADIUS) continue;
    if (Math.abs(actor.y + actor.height * 0.5 - aim.y) > actor.height) continue;
    const top = headTopOf(actor);
    if (top > highestTop) highestTop = top;
  }
  if (highestTop > -Infinity) ensureHeadroom(place, aim, highestTop, fov, 0.09, 0.55);
}
