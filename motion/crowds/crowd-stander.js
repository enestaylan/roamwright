/**
 * A crowd figure's first record for one who stands where it is put (a sentry, a camp's folk about their fires, a clan massed
 * round a clearing) or paces between two points: the record a crowd kit takes (`crowd-figure.js`), its ground looked up once
 * where it stands. Its gait's phase and its size are drawn from the stream in that order, after whatever the caller drew for
 * its facing.
 *
 * ```js
 * const sentry = stander(4, -2, 1.6, mulberry32(3), { role: 'guard' });
 * const watch = pacer([0, 0], [14, 0], { pace: 0.8, halt: 4, random: mulberry32(4) });
 * ```
 *
 * @level part
 * @need a sentry who stands at his post or paces to and fro
 * @module
 */

/** A figure's size by default: from `min` to `min + spread` of the crowd's height. */
export const STANDER_SIZE = Object.freeze({ min: 0.94, spread: 0.12 });

/**
 * One who stands at (x, z) facing `yaw`.
 *
 * @param {number} x
 * @param {number} z
 * @param {number|undefined} yaw Facing angle in radians, or `undefined` to omit.
 * @param {() => number} random The stream its gait's phase (and its size, unless given) is drawn from.
 * @param {object} [options] What else is known of the person.
 * @param {number} [options.scale] Its size, given; else drawn between `size.min` and `size.min + size.spread`.
 * @param {{ min: number, spread: number }} [options.size] The sizes its own is drawn from.
 * @param {number} [options.phase=20] The span its gait's phase is drawn over.
 * @param {boolean} [options.steady=true] It holds its place when the crowd is alarmed.
 * @param {string} [options.role] Optional idle behaviour (`'talk'`, `'wait'`, `'ground'`, etc.).
 * @param {number} [options.home] Optional share of the night at which the figure goes indoors.
 * @param {number} [options.ground] Optional fixed ground elevation, metres.
 * @param {number} [options.fall] Optional lean/fall fraction.
 * @param {number} [options.halt] Seconds a pacer stands at each end of its way before turning back.
 * @returns {{ ax: number, az: number, bx: number, bz: number, sp: 0, yaw?: number, role?: string, ph: number, s: number, home?:
 *   number, ground?: number, fall?: number, steady?: true }}
 */
export function stander(x, z, yaw, random, options = {}) {
  return pacer([x, z], [x, z], { pace: 0, yaw, random, ...options });
}

/**
 * One who paces from (ax, az) to (bx, bz) and back at `pace` metres a second (0 to stand at the first), facing `yaw`.
 * @param {[number, number]} from Where it starts, `[ax, az]`, metres.
 * @param {[number, number]} to Where it turns back, `[bx, bz]`.
 * @param {object} options
 * @param {number} options.pace Metres a second.
 * @param {number} [options.yaw] Which way it faces, radians.
 * @param {() => number} options.random The stream its gait's phase (and its size, unless given) is drawn from.
 * @param {number} [options.scale] Its size, given.
 * @param {{ min: number, spread: number }} [options.size] The sizes its own is drawn from, unless given.
 * @param {number} [options.phase=20] The span its gait's phase is drawn over.
 * @param {boolean} [options.steady=true] It holds its place when the crowd is alarmed.
 * @param {string} [options.role] What it does while it stands.
 * @param {number} [options.home] The share of the night at which it goes indoors.
 * @param {number} [options.ground] The height of the ground it stands on, metres.
 * @param {number} [options.fall] How far it leans or has fallen, 0 to 1.
 * @param {number} [options.halt] Seconds it stands at each end of its way.
 * @returns {object} Its record; optional keys included only when supplied, `steady` only when true.
 */
export function pacer(
  [ax, az],
  [bx, bz],
  { pace, yaw, random, scale, size = STANDER_SIZE, phase = 20, steady = true, role, home, ground, fall, halt },
) {
  const phaseShare = random() * phase,
    scaled = scale ?? size.min + random() * size.spread;
  return {
    ax,
    az,
    bx,
    bz,
    sp: pace,
    ...(yaw !== undefined && { yaw }),
    ...(role !== undefined && { role }),
    ph: phaseShare,
    s: scaled,
    ...(home !== undefined && { home }),
    ...(ground !== undefined && { ground }),
    ...(fall !== undefined && { fall }),
    ...(halt !== undefined && { halt }),
    ...(steady && { steady: true }),
  };
}

/**
 * A walker laid out about one point, moved to another: the ends of a way walked to and fro, the middle of a circle, and every
 * leg of a round, so nobody walks off to where the round was first drawn.
 *
 * @template {object} T
 * @param {T} walker Walker as `planRoutine`, `pacer` or `penRound` lays one out; left as it is.
 * @param {number} x Metres east to move it by.
 * @param {number} z Metres south.
 * @returns {T} The moved walker.
 */
export function movedWalker(walker, x, z) {
  const moved = { ...walker, ax: walker.ax + x, az: walker.az + z, bx: walker.bx + x, bz: walker.bz + z };
  if (walker.legs) moved.legs = walker.legs.map(leg => ({ ...leg, x0: leg.x0 + x, z0: leg.z0 + z }));
  return moved;
}
