/**
 * How a beast of a crowd lies to the ground it stands on: tipped nose up or nose down along the slope from its hind feet to its fore
 * feet, where one drawn level would stand with its quarters in the hill and its forefeet in the air.
 *
 * ```js
 * const cow = { s: 1, dir: 0.4 };
 * const tip = slopeUnder(cow, { x: 4, z: 2 }, { ground: (x, z) => z * 0.2 }, seconds); // radians, nose down above 0
 * ```
 *
 * @level part
 * @need cattle and horses of a crowd that lie along the hill they stand on
 * @module
 */
import { cycleDelta } from '../../math/numbers/periodic.js';
import { TAU, clamp } from '../../math/numbers/scalar.js';

const FEET = 0.62, // metres from a beast's middle to its fore and its hind feet, for its size
  STEEPEST = 0.75, // radians: a beast stands no steeper, whatever the bank
  MOVED = 0.35, // metres it goes, and radians it turns, before the ground under it is read again
  TURNED = 0.15,
  EASE = 5, // how fast it comes to a new slope, per second,
  UNSEEN = 0.5; // and the seconds unseen after which it simply lies as the ground does

/**
 * The tip of a beast to the ground under it. What it read last is kept on the beast, so one that stands reads nothing.
 *
 * @param {object} beast The crowd's member: its size `s` and heading `dir`; `slope` is kept on it.
 * @param {{ x: number, z: number }} at Where it stands.
 * @param {{ ground: (x: number, z: number) => number }} space Whose ground it is on, metres.
 * @param {number} clock Seconds.
 * @returns {number} Radians, nose down more than none.
 */
export function slopeUnder(beast, at, space, clock) {
  const slope = (beast.slope ??= { x: Infinity, z: 0, dir: 0, to: 0, now: 0, seen: -Infinity }),
    gone = clock - slope.seen;
  slope.seen = clock;
  if (Math.hypot(at.x - slope.x, at.z - slope.z) > MOVED || Math.abs(cycleDelta(slope.dir, beast.dir, TAU)) > TURNED) {
    const reach = FEET * beast.s,
      forthX = Math.sin(beast.dir) * reach,
      forthZ = Math.cos(beast.dir) * reach,
      rise = space.ground(at.x + forthX, at.z + forthZ) - space.ground(at.x - forthX, at.z - forthZ);
    slope.x = at.x;
    slope.z = at.z;
    slope.dir = beast.dir;
    slope.to = clamp(-Math.atan2(rise, 2 * reach), -STEEPEST, STEEPEST);
  }
  slope.now = gone > UNSEEN || gone < 0 ? slope.to : slope.now + (slope.to - slope.now) * (1 - Math.exp(-EASE * gone));
  return slope.now;
}
