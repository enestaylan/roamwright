/**
 * Pushes that throw the things and people of a scene: a blast, a gust, a blow of the ground.
 *
 * ```js
 * const feel = ({ x, z, strength }) => console.log(`a blow at ${x}, ${z}: ${strength}`);
 * sceneImpulse(feel, 12, 0, -40, 0.6);
 * ```
 *
 * @level part
 * @need the ground shaking under a blow or a blast, felt by the camera
 * @module
 */

// One record serves every camera impulse: listeners consume it synchronously, and sending one allocates nothing in a frame.
const impulse = { x: 0, y: 0, z: 0, strength: 0 };

/**
 * Send a camera shake about a world point to a scene's impulse listener.
 * The listener receives one reused `{ x, y, z, strength }` record synchronously; it must copy the record if it retains it.
 * Non-positive or non-numeric strengths, and calls without a listener, send nothing.
 * @param {((impulse: { x: number, y: number, z: number, strength: number }) => void) | null} onImpulse Impulse listener.
 * @param {number} x World x coordinate in metres.
 * @param {number} y World y coordinate in metres.
 * @param {number} z World z coordinate in metres.
 * @param {number} strength Shake strength from 0 to 1.
 */
export function sceneImpulse(onImpulse, x, y, z, strength) {
  if (!(strength > 0) || !onImpulse) return;
  impulse.x = x;
  impulse.y = y;
  impulse.z = z;
  impulse.strength = strength;
  onImpulse(impulse);
}
