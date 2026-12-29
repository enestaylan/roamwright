/**
 * The pool falling water digs under itself: rounded, wider than the river that leaves it, and the banks of the first reach below
 * it, which wander where the flood has eaten them. The ground is cut by it (`geometry/land/land-waters.js`) and the river's ribbon
 * laid wide enough to fill it (`geometry/land/stream.js`). Plain numbers, worker-safe.
 *
 * ```js
 * const further = poolReach(4, 10); // four metres past the foot of a fall of a river ten wide
 * ```
 *
 * @level part
 * @need the round pool a waterfall has dug, and the banks of the stream below it
 * @module
 */

import { clamp, sstep } from '../../math/numbers/scalar.js';

/** The shape of a pool under a fall; lengths in widths of its river, unless said. */
export const FALL_POOL = Object.freeze({
  /** How much further out its bank lies than the river's, as a share of the river's half width, and at the most, metres. */
  wider: 0.8,
  most: 7,
  /** Where it is widest, past the foot of the fall, and where it has narrowed to the river again. */
  widest: 1.1,
  ends: 3.4,
  /** How far its banks wander in and out, as a share of the river's width, and at the most, metres; */
  wanders: 0.28,
  wandersMost: 3,
  /** over how many metres from one bay to the next: the ground has to have points enough to show it; */
  bay: 21,
  /** and the metres past the foot over which that dies away. */
  settles: [40, 130],
});

const bump = past => sstep(0, FALL_POOL.widest, past) * sstep(FALL_POOL.ends, FALL_POOL.widest, past);
const wandering = (past, width) =>
  Math.min(FALL_POOL.wanders * width, FALL_POOL.wandersMost) *
  sstep(0, 0.6 * width, past) *
  sstep(FALL_POOL.settles[1], FALL_POOL.settles[0], past);
const widening = (past, width) => Math.min(FALL_POOL.wider * width * 0.5, FALL_POOL.most) * bump(past / width);

/**
 * How many metres further out than the river's own the bank of a pool may lie: what a ribbon has to reach to fill it.
 * @param {number} past - Metres past the foot of the fall.
 * @param {number} width - The river's width, metres.
 * @returns {number} Metres on each side, 0 above the foot.
 */
export const poolReach = (past, width) => (past <= 0 ? 0 : widening(past, width) + wandering(past, width));

/**
 * How many metres further out than the river's own the bank of a pool lies at a place.
 * @param {number} past - Metres past the foot of the fall.
 * @param {number} width - The river's width, metres.
 * @param {object} place - Where, and by which noise the banks wander.
 * @param {number} place.x - World X of the place.
 * @param {number} place.z - World Z of the place.
 * @param {(x: number, z: number, channel: number) => number} place.noise - Seeded value noise, 0 to 1.
 * @param {number} place.channel - The channel of it the banks wander by.
 * @returns {number} Metres, negative where the bank stands into the river.
 */
export function poolBank(past, width, { x, z, noise, channel }) {
  if (past <= 0) return 0;
  const wander = wandering(past, width);
  if (!wander) return widening(past, width);
  const near = 1 / FALL_POOL.bay,
    broad = noise(x * near, z * near, channel) - 0.5,
    small = noise(x * near * 2.3 + 40, z * near * 2.3, channel) - 0.5;
  return widening(past, width) + wander * clamp(2.4 * broad + 0.9 * small, -1, 1);
}
