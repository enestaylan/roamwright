/**
 * A visitor taken to someone: the spot a few paces before them, and, once there, the look at them, from the air where they stand on a roof or
 * a ledge that nobody can walk to.
 *
 * ```js
 * const miller = { x: 40, z: -20, yaw: 0 }; // facing south, towards +z
 * beforeSomeone(miller); // { x: 40, z: -16, lookX: 40, lookZ: -20 }: where the visitor is set down, and what they look at
 * const eyes = { x: 40, y: 1.7, z: -16 };
 * lookAtSomeone(eyes, { ...miller, y: 0, height: 1.8 }, { floor: 1.7 }); // { fly: false, y: 1.7, pitch: -0.12 }
 * lookAtSomeone(eyes, { ...miller, y: 9, height: 1.8 }, { floor: 1.7, mayFly: true }); // y: 10.7: up at the roof they stand on
 * ```
 *
 * Worker-safe: imports nothing of Three.js or the DOM.
 * @level page
 * @need a journey that ends face to face with someone, wherever they stand
 * @module
 */

const PACES = 4, // metres before them
  LOOK_AT = 1.235 / 1.8, // of someone's height: the visitor looks at their breast, and sees the whole of them
  OUT_OF_REACH = 2, // metres over the visitor's eyes from which one has to fly to them
  OVER = 0.5; // metres over that at which a flyer hangs

/**
 * @param {{ x: number, z: number, yaw: number }} someone Where they stand and the way they face, radians: 0 towards +z.
 * @param {number} [paces=4] Metres before them.
 * @returns {{ x: number, z: number, lookX: number, lookZ: number }}
 */
export const beforeSomeone = ({ x, z, yaw }, paces = PACES) => ({
  x: x + Math.sin(yaw) * paces,
  z: z + Math.cos(yaw) * paces,
  lookX: x,
  lookZ: z,
});

/**
 * How a visitor who stands before someone looks at them.
 *
 * @param {{ x: number, y: number, z: number }} eyes The visitor's, in metres.
 * @param {{ x: number, y: number, z: number, height: number }} someone Their feet, and how tall they are.
 * @param {object} options
 * @param {number} options.floor How high the visitor's eyes are when they stand there.
 * @param {boolean} [options.isFlying=false]
 * @param {boolean} [options.mayFly=false] Whether one can take to the air there.
 * @returns {{ fly: boolean, y: number, pitch: number }} Whether they are to be in the air, how high their eyes are then, and how far they look
 *   up, radians.
 */
export function lookAtSomeone(eyes, { x, y, z, height }, { floor, isFlying = false, mayFly = false }) {
  const breast = y + height * LOOK_AT,
    fly = isFlying || (mayFly && breast > floor + OUT_OF_REACH),
    at = fly ? Math.max(floor, breast + OVER) : eyes.y;
  return { fly, y: at, pitch: Math.atan2(breast - at, Math.hypot(eyes.x - x, eyes.z - z)) };
}
