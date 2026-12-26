/**
 * Spray thrown up along a line of breakers far off: a reef, a bar, the mouth of a bay, where the waves themselves are too small to see. What throws
 * the spray is the world's own (`particle-bursts.js`).
 *
 * ```js
 * import { surfSpray } from 'roamwright/rendering/effects/surf-spray.js';
 *
 * const spray = (x, y, z, count, size, up) => {}; // the world's own: throws `count` drops from there
 * const surf = surfSpray(spray, { x: 0, z: -110, level: 0.5 });
 * surf(0.016); // in every frame, the seconds since the last
 * ```
 *
 * @level matter
 * @need white water on a reef or a bar seen from the shore
 * @module
 */

/**
 * Makes the breakers.
 *
 * @param {(x: number, y: number, z: number, count: number, size: number, up: number) => void} spray Throws one burst.
 * @param {object} line Where they break, metres.
 * @param {number} [line.x=0] The middle of the line.
 * @param {number} line.z
 * @param {number} line.level How high the water lies.
 * @param {number} [line.crests=5] How many bursts stand side by side in one wave.
 * @param {number} [line.apart=3] And how far apart.
 * @param {number} [line.wanders=8] How far a wave strays along the line, and most of that, across it.
 * @param {number} [line.every=0.085] The seconds between one and the next.
 * @param {number} [line.count=6] The drops of a burst.
 * @param {number} [line.size=3] Its breadth.
 * @param {[number, number]} [line.up=[2, 8]] How fast it goes up, least and most, metres a second.
 * @returns {(delta: number) => void} What moves them on by some seconds.
 */
export function surfSpray(spray, { x = 0, z, level, crests = 5, apart = 3, wanders = 8, every = 0.085, count = 6, size = 3, up = [2, 8] }) {
  let next = 0,
    wave = 0;
  return delta => {
    next -= delta;
    if (next > 0) return;
    next = every;
    const swing = wave++ * 0.41;
    for (let i = 0; i < crests; i++) {
      const side = i - (crests - 1) / 2,
        high = up[0] + ((up[1] - up[0]) * (1 + Math.sin(swing + side))) / 2;
      spray(
        x + wanders * Math.sin(swing) + side * apart,
        level,
        z + 0.875 * wanders * Math.cos(swing * 0.58 + side * 0.32),
        count,
        size,
        high,
      );
    }
  };
}
