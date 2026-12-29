/**
 * How long a fall takes and how fast it ends: gravity against the drag of the air, which grows with the square of the speed.
 * Metres, seconds, metres a second.
 *
 * ```js
 * const time = fallSeconds(120); // from 120 m, in air
 * const speed = fallSpeed(120);
 * ```
 *
 * @level matter
 * @need how long a fall from a height takes and how fast it ends
 * @module
 */

/** Metres a second a second at the ground. */
export const GRAVITY = 9.81;
/**
 * The speed at which the air carries a falling person's weight, metres a second: about 53 lying flat on the air, as is commonly
 * given for a skydiver before the canopy opens. An estimate for anyone else.
 */
export const BODY_TERMINAL = 53;

/**
 * The speed after a fall of `height` metres from rest.
 * @param {number} height
 * @param {number} [terminal] - The speed at which air holds the weight; Infinity for no air.
 * @returns {number}
 */
export function fallSpeed(height, terminal = BODY_TERMINAL) {
  if (height <= 0) return 0;
  if (terminal === Infinity) return Math.sqrt(2 * GRAVITY * height);
  return terminal * Math.sqrt(1 - Math.exp((-2 * GRAVITY * height) / (terminal * terminal)));
}

/**
 * The seconds a fall of `height` metres takes, from rest or with a speed upward at the start (`up`, for a leap or a throw).
 * @param {number} height - Metres from where it begins down to where it ends; may be under 0 for a throw that ends higher.
 * @param {number} [terminal] - The speed at which air holds the weight; Infinity for no air.
 * @param {number} [up=0] - Metres a second upward at the start.
 * @returns {number} NaN when the throw never comes as high as it should end.
 */
export function fallSeconds(height, terminal = BODY_TERMINAL, up = 0) {
  // the way up is short and slow, and the air is left out of it
  const rise = up > 0 ? (up * up) / (2 * GRAVITY) : 0,
    down = height + rise;
  if (down < 0) return NaN;
  const climbs = up > 0 ? up / GRAVITY : 0;
  if (terminal === Infinity) return climbs + Math.sqrt((2 * down) / GRAVITY);
  return climbs + (terminal / GRAVITY) * Math.acosh(Math.exp((GRAVITY * down) / (terminal * terminal)));
}
