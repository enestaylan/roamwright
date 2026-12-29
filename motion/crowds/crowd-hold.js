/**
 * Standard-bearer arm hold and world-space pole grip tracking for instanced crowd figures.
 * Sets the right arm around a carried pole over any underlying pose, and records the posed
 * fist position and upright axis in world space each frame so standard meshes align cleanly.
 *
 * ```js
 * const lance = crowdHold(); // for `held` of whoever bears it
 * const [gx, gy, gz] = [lance.fx, lance.fy, lance.fz]; // where the hand has it
 * ```
 *
 * @level part
 * @need a flag or a lance that stays in the hand of somebody of a crowd
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';

// Right arm Euler angles (radians) holding a pole upright before the right chest.
const HOLD_ARM = [0.25, 0.2];
const HOLD_FORE = -2.1;
const HAND = 14; // right hand bone index

// Default figure-space grip when the bearer is drawn far off (baked walk) or before first near pose.
const FAR_GRIP = { x: -0.19, y: 1.2, z: 0.27, ride: -0.47 };

/**
 * Overrides or blends the right arm bones of a crowd rig into a vertical pole-holding pose.
 *
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Its `right` arm is turned, against how `root` leans.
 * @param {number} k Blend weight `[0, 1]` (`1` standing, easing toward `0` as a bearer falls).
 */
export function holdPose({ root, right }, k) {
  const arm = right.upper.rotation,
    hand = right.hand.rotation,
    wrist = -Math.PI / 2 - root.rotation.x - HOLD_ARM[0] - HOLD_FORE;
  if (k >= 1) {
    arm.set(HOLD_ARM[0], 0, HOLD_ARM[1]);
    right.fore.rotation.x = HOLD_FORE;
    hand.set(wrist, HOLD_ARM[1], 0);
    return;
  }
  arm.set(lerp(arm.x, HOLD_ARM[0], k), lerp(arm.y, 0, k), lerp(arm.z, HOLD_ARM[1], k));
  right.fore.rotation.x = lerp(right.fore.rotation.x, HOLD_FORE, k);
  hand.set(lerp(hand.x, wrist, k), lerp(hand.y, HOLD_ARM[1], k), lerp(hand.z, 0, k));
}

/**
 * Allocates a reusable pole-grip state record filled in place each frame for a standard-bearer.
 *
 * @returns {{
 *   fx: number, fy: number, fz: number,
 *   ux: number, uy: number, uz: number,
 *   x: number, y: number, z: number,
 *   ax: number, ay: number, az: number,
 *   floor: number, frame: number,
 * }}
 */
export function crowdHold() {
  return {
    fx: 0,
    fy: 0,
    fz: 0,
    ux: 0,
    uy: 1,
    uz: 0,
    x: 0,
    y: 0,
    z: 0,
    ax: 0,
    ay: 1,
    az: 0,
    floor: 0,
    frame: -1,
  };
}

/**
 * Computes a bearer's figure-space grip point (`fx, fy, fz`) and upright axis (`ux, uy, uz`)
 * from the posed world bone transforms `posed` (12 numbers per bone) and the variant's hand-local grip offset.
 *
 * @param {ReturnType<typeof crowdHold>} held Bearer hold record written in place.
 * @param {number[]} grip Hand-bone-local `[x, y, z]` grip centre in metres.
 * @param {Float64Array|number[]} posed Flat posed bone matrices (12 numbers per bone: 3 basis columns + translation).
 */
export function gripPosed(held, grip, posed) {
  const handAt = HAND * 12,
    gx = grip[0],
    gy = grip[1],
    gz = grip[2];
  // (the rig is posed as made and drawn mirrored, its right hand at -x: crowd-pose.js)
  held.fx = -(posed[handAt] * gx + posed[handAt + 3] * gy + posed[handAt + 6] * gz + posed[handAt + 9]);
  held.fy = posed[handAt + 1] * gx + posed[handAt + 4] * gy + posed[handAt + 7] * gz + posed[handAt + 10];
  held.fz = posed[handAt + 2] * gx + posed[handAt + 5] * gy + posed[handAt + 8] * gz + posed[handAt + 11];
  const n =
    Math.sqrt(posed[handAt + 6] * posed[handAt + 6] + posed[handAt + 7] * posed[handAt + 7] + posed[handAt + 8] * posed[handAt + 8]) || 1;
  held.ux = -posed[handAt + 6] / n;
  held.uy = posed[handAt + 7] / n;
  held.uz = posed[handAt + 8] / n;
}

/**
 * Transforms a bearer's figure-space grip into world space using its current `place`.
 *
 * @param {{ held: ReturnType<typeof crowdHold>, mounted?: boolean, lift?: number }} person Bearer crowd figure.
 * @param {{ x: number, y: number, z: number, s: number, rx: number, ry: number }} place Placement record (`placement()`).
 * @param {boolean} posed True when `gripPosed` updated figure-space coords this frame; false to use the upright far fallback.
 * @param {number} [frame] Optional frame number stamped onto `held.frame`.
 */
export function holdAt(person, place, posed, frame) {
  const held = person.held;
  if (!posed) {
    held.fx = FAR_GRIP.x;
    held.fy = FAR_GRIP.y + (person.mounted ? FAR_GRIP.ride : 0);
    held.fz = FAR_GRIP.z;
    held.ux = held.uz = 0;
    held.uy = 1;
  }
  const scale = place.s,
    cosPitch = Math.cos(place.rx),
    sinPitch = Math.sin(place.rx),
    cosYaw = Math.cos(place.ry),
    sinYaw = Math.sin(place.ry);
  const fx = held.fx,
    fy = held.fy,
    fz = held.fz,
    ux = held.ux,
    uy = held.uy,
    uz = held.uz;
  held.x = place.x + scale * (cosYaw * fx + sinYaw * sinPitch * fy + cosPitch * sinYaw * fz);
  held.y = place.y + scale * (cosPitch * fy - sinPitch * fz);
  held.z = place.z + scale * (-sinYaw * fx + cosYaw * sinPitch * fy + cosPitch * cosYaw * fz);
  held.ax = cosYaw * ux + sinYaw * sinPitch * uy + cosPitch * sinYaw * uz;
  held.ay = cosPitch * uy - sinPitch * uz;
  held.az = -sinYaw * ux + cosYaw * sinPitch * uy + cosPitch * cosYaw * uz;
  held.floor = place.y - person.lift;
  if (frame !== undefined) held.frame = frame;
}
