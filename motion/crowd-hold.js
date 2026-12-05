/**
 * Standard-bearer arm hold and world-space pole grip tracking for instanced crowd figures.
 * Sets the right arm around a carried pole over any underlying pose, and records the posed
 * fist position and upright axis in world space each frame so standard meshes align cleanly.
 * @module
 */

import { lerp } from '../math/scalar.js';

/** Radius (metres) of a carried standard pole around which a bearer's right fist is sculpted. */
export const BEARER_POLE = 0.024;

// Right arm Euler angles (radians) holding a pole upright before the right chest.
const HOLD_ARM = [0.25, 0.2];
const HOLD_FORE = -2.1;
const HAND = 14; // right hand bone index

// Default figure-space grip when the bearer is drawn far off (baked walk) or before first near pose.
const FAR_GRIP = { x: 0.19, y: 1.2, z: 0.27, ride: -0.47 };

/**
 * Overrides or blends the right arm bones of a crowd rig into a vertical pole-holding pose.
 *
 * @param {Array<{ rotation: { x: number, y: number, z: number, set: Function } }>} b Crowd rig bones array.
 * @param {number} k Blend weight `[0, 1]` (`1` standing, easing toward `0` as a bearer falls).
 */
export function holdPose(b, k) {
  const arm = b[4].rotation,
    hand = b[HAND].rotation,
    wrist = -Math.PI / 2 - b[0].rotation.x - HOLD_ARM[0] - HOLD_FORE;
  if (k >= 1) {
    arm.set(HOLD_ARM[0], 0, HOLD_ARM[1]);
    b[5].rotation.x = HOLD_FORE;
    hand.set(wrist, HOLD_ARM[1], 0);
    return;
  }
  arm.set(lerp(arm.x, HOLD_ARM[0], k), lerp(arm.y, 0, k), lerp(arm.z, HOLD_ARM[1], k));
  b[5].rotation.x = lerp(b[5].rotation.x, HOLD_FORE, k);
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
 * from the posed world bone transforms `W` (12 numbers per bone) and the variant's hand-local grip offset.
 *
 * @param {ReturnType<typeof crowdHold>} held Bearer hold record written in place.
 * @param {number[]} grip Hand-bone-local `[x, y, z]` grip centre in metres.
 * @param {Float64Array|number[]} W Flat posed bone matrices (12 numbers per bone: 3 basis columns + translation).
 */
export function gripPosed(held, grip, W) {
  const m = HAND * 12,
    gx = grip[0],
    gy = grip[1],
    gz = grip[2];
  held.fx = W[m] * gx + W[m + 3] * gy + W[m + 6] * gz + W[m + 9];
  held.fy = W[m + 1] * gx + W[m + 4] * gy + W[m + 7] * gz + W[m + 10];
  held.fz = W[m + 2] * gx + W[m + 5] * gy + W[m + 8] * gz + W[m + 11];
  const n = Math.sqrt(W[m + 6] * W[m + 6] + W[m + 7] * W[m + 7] + W[m + 8] * W[m + 8]) || 1;
  held.ux = W[m + 6] / n;
  held.uy = W[m + 7] / n;
  held.uz = W[m + 8] / n;
}

/**
 * Transforms a bearer's figure-space grip into world space using its current placement `p`.
 *
 * @param {{ held: ReturnType<typeof crowdHold>, mounted?: boolean, lift?: number }} g Bearer crowd figure.
 * @param {{ x: number, y: number, z: number, s: number, rx: number, ry: number }} p Placement record (`placement()`).
 * @param {boolean} posed True when `gripPosed` updated figure-space coords this frame; false to use the upright far fallback.
 * @param {number} [frame] Optional frame number stamped onto `held.frame`.
 */
export function holdAt(g, p, posed, frame) {
  const h = g.held;
  if (!posed) {
    h.fx = FAR_GRIP.x;
    h.fy = FAR_GRIP.y + (g.mounted ? FAR_GRIP.ride : 0);
    h.fz = FAR_GRIP.z;
    h.ux = h.uz = 0;
    h.uy = 1;
  }
  const s = p.s,
    a = Math.cos(p.rx),
    b = Math.sin(p.rx),
    c = Math.cos(p.ry),
    d = Math.sin(p.ry);
  const fx = h.fx,
    fy = h.fy,
    fz = h.fz,
    ux = h.ux,
    uy = h.uy,
    uz = h.uz;
  h.x = p.x + s * (c * fx + d * b * fy + a * d * fz);
  h.y = p.y + s * (a * fy - b * fz);
  h.z = p.z + s * (-d * fx + c * b * fy + a * c * fz);
  h.ax = c * ux + d * b * uy + a * d * uz;
  h.ay = a * uy - b * uz;
  h.az = -d * ux + c * b * uy + a * c * uz;
  h.floor = p.y - g.lift;
  if (frame !== undefined) h.frame = frame;
}
