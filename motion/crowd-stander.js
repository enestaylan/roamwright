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
 * @param {number|undefined} yaw Facing angle in radians, or `undefined` to omit.
 * @param {() => number} random The stream its gait's phase (and its size, unless given) is drawn from.
 * @param {object} [o]
 * @param {number} [o.scale] Its size, given; else drawn between `size.min` and `size.min + size.spread`.
 * @param {{ min: number, spread: number }} [o.size]
 * @param {number} [o.phase=20] The span its gait's phase is drawn over.
 * @param {boolean} [o.steady=true] It holds its place when the crowd is alarmed.
 * @param {string} [o.role] Optional idle behaviour (`'talk'`, `'wait'`, `'ground'`, etc.).
 * @param {number} [o.home] Optional share of the night at which the figure goes indoors.
 * @param {number} [o.ground] Optional fixed ground elevation, metres.
 * @param {number} [o.fall] Optional lean/fall fraction.
 * @param {number} [o.halt] Seconds a pacer stands at each end of its way before turning back.
 * @returns {{ ax: number, az: number, bx: number, bz: number, sp: 0, yaw?: number, role?: string, ph: number, s: number, home?: number, ground?: number, fall?: number, steady?: true }}
 */
export function stander(x, z, yaw, random, options = {}) {
  return pacer(x, z, x, z, 0, yaw, random, options);
}

/**
 * One who paces from (ax, az) to (bx, bz) and back at `pace` metres a second (0 to stand at the first), facing `yaw`.
 * @param {number} ax
 * @param {number} az
 * @param {number} bx
 * @param {number} bz
 * @param {number} pace
 * @param {number|undefined} yaw Facing angle in radians, or `undefined` to omit.
 * @param {() => number} random
 * @param {object} [o] As {@link stander}'s.
 * @returns {object} Its record; optional keys included only when supplied, `steady` only when true.
 */
export function pacer(
  ax,
  az,
  bx,
  bz,
  pace,
  yaw,
  random,
  { scale, size = STANDER_SIZE, phase = 20, steady = true, role, home, ground, fall, halt } = {},
) {
  const ph = random() * phase,
    s = scale ?? size.min + random() * size.spread;
  return {
    ax,
    az,
    bx,
    bz,
    sp: pace,
    ...(yaw !== undefined && { yaw }),
    ...(role !== undefined && { role }),
    ph,
    s,
    ...(home !== undefined && { home }),
    ...(ground !== undefined && { ground }),
    ...(fall !== undefined && { fall }),
    ...(halt !== undefined && { halt }),
    ...(steady && { steady: true }),
  };
}
