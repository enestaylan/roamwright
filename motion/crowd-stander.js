/**
 * A crowd figure's first record for one who stands where it is put (a sentry, a camp's folk about their fires, a clan massed
 * round a clearing) or paces between two points: the record a crowd kit takes (`crowd-figure.js`), its ground looked up once
 * where it stands. Its gait's phase and its size are drawn from the stream in that order, after whatever the caller drew for
 * its facing.
 * @module
 */

/** A figure's size by default: from `min` to `min + spread` of the crowd's height. */
export const STANDER_SIZE = Object.freeze({ min: 0.94, spread: 0.12 });

/**
 * One who stands at (x, z) facing `yaw`.
 * @param {number} x
 * @param {number} z
 * @param {number} yaw
 * @param {() => number} random The stream its gait's phase (and its size, unless given) is drawn from.
 * @param {object} [o]
 * @param {number} [o.scale] Its size, given; else drawn between `size.min` and `size.min + size.spread`.
 * @param {{ min: number, spread: number }} [o.size]
 * @param {number} [o.phase=20] The span its gait's phase is drawn over.
 * @param {boolean} [o.steady=true] It holds its place when the crowd is alarmed.
 * @returns {{ ax: number, az: number, bx: number, bz: number, sp: 0, yaw: number, ph: number, s: number, steady?: true }}
 */
export function stander(x, z, yaw, random, { scale, size = STANDER_SIZE, phase = 20, steady = true } = {}) {
  return pacer(x, z, x, z, 0, yaw, random, { scale, size, phase, steady });
}

/**
 * One who paces from (ax, az) to (bx, bz) and back at `pace` metres a second (0 to stand at the first), facing `yaw`.
 * @param {number} ax
 * @param {number} az
 * @param {number} bx
 * @param {number} bz
 * @param {number} pace
 * @param {number} yaw
 * @param {() => number} random
 * @param {object} [o] As {@link stander}'s.
 * @returns {object} Its record; `steady` only when it holds its place.
 */
export function pacer(ax, az, bx, bz, pace, yaw, random, { scale, size = STANDER_SIZE, phase = 20, steady = true } = {}) {
  const ph = random() * phase,
    s = scale ?? size.min + random() * size.spread;
  return { ax, az, bx, bz, sp: pace, yaw, ph, s, ...(steady && { steady: true }) };
}
