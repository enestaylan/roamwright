/**
 * Berths along a harbour's piers for boats that sail by day (`createBoatSailing`): where each lies, bow out, and her passages: out past the pier's end in
 * the morning, and in the evening in down the water beside the pier, round in a turn at its inner end, and alongside again.
 *
 * ```js
 * import { course } from 'roamwright/math/plane/ways.js';
 * import { berthAt, wayHomeTo, wayOutOf } from 'roamwright/motion/ships/pier-berths.js';
 *
 * const berth = berthAt({ ex: 0, ez: 0, dir: 0 }, { inward: 7, off: 4.4 }), // a pier's end, and the way in along it
 *   out = wayOutOf(berth, course([[-80, 0], [-120, 30], [-90, 60]]), 10, 1),
 *   home = wayHomeTo(berth, -90, 20, 1, 0);
 * ```
 *
 * @level part
 * @need where a small boat lies at a pier, and how she leaves it and comes back
 * @module
 */
import { along, passage } from '../../math/plane/ways.js';

/** How a boat goes about it, metres: the radius of her turn at the inner end, how far out she clears the pier, and where she shapes her course. */
export const PIER_WAYS = Object.freeze({ turn: 6, mouth: 18, offing: 55 });

/**
 * A berth beside a pier.
 *
 * @param {object} pier
 * @param {number} pier.ex Its end, metres.
 * @param {number} pier.ez
 * @param {number} pier.dir The direction in along it, radians.
 * @param {object} told
 * @param {number} told.inward Metres in from the pier's end.
 * @param {number} told.off Metres off the pier, on its left going out; under 0 on its right.
 * @param {object} [told.ways] Other numbers than PIER_WAYS.
 * @returns {{ x: number, z: number, yaw: number, at: Function, inward: number, off: number, ways: object }} Where she lies, bow out (a boat's bow is her
 *   -z); `at(out, off)` gives a point `out` metres out from the pier's end and `off` metres from it on her own side.
 */
export function berthAt({ ex, ez, dir: inland }, { inward, off, ways = {} }) {
  const [nx, nz] = [-Math.cos(inland), -Math.sin(inland)], // out along the pier
    side = Math.sign(off),
    [ux, uz] = [-nz * side, nx * side], // off it, toward her
    away = Math.abs(off),
    at = (out, aside) => [ex + nx * out + ux * aside, ez + nz * out + uz * aside],
    [x, z] = at(-inward, away);
  return { x, z, yaw: Math.atan2(-nx, -nz), at, inward, off: away, ways: { ...PIER_WAYS, ...ways } };
}

/**
 * Her passage out: from her berth, past the pier's end and away to join her course.
 *
 * @param {object} berth `berthAt`'s own.
 * @param {Function} berth.at Its points, `at(out, off)`.
 * @param {number} berth.inward How far in from the pier's end she lies, metres.
 * @param {number} berth.off How far off the pier, metres.
 * @param {object} berth.ways The numbers she goes by.
 * @param {object} course Her course (`course`, of math/plane/ways.js).
 * @param {number} join How far along it she joins it, metres.
 * @param {number} dir The way she sails it: 1 or -1.
 * @returns {object} The passage, as `passage` gives it.
 */
export function wayOutOf({ at, inward, off, ways: { mouth, offing } }, course, join, dir) {
  const { x, z } = along(course, join, {}),
    on = along(course, join + dir * 25, {}),
    points = [at(-inward, off), at(-inward + 9, off + 0.6), at(mouth, off + 5), at(offing, off + 14), [x, z]];
  return passage(at(-inward - 6, off), points, [on.x, on.z]);
}

/**
 * Her passage home: to the pier's mouth, in down the water beside it, round, and alongside.
 *
 * @param {object} berth `berthAt`'s own.
 * @param {Function} berth.at Its points, `at(out, off)`.
 * @param {number} berth.inward How far in from the pier's end she lies, metres.
 * @param {number} berth.off How far off the pier, metres.
 * @param {object} berth.ways The numbers she goes by.
 * @param {number} x Where she is, metres.
 * @param {number} z
 * @param {number} dx The way she heads.
 * @param {number} dz
 * @returns {object} The passage.
 */
export function wayHomeTo({ at, inward, off, ways: { turn, mouth, offing } }, x, z, dx, dz) {
  const long = Math.hypot(dx, dz) || 1,
    [ahead, aside] = [dx / long, dz / long],
    lane = off + 2 * turn, // the water she comes in by, a turn's breadth off her berth
    round = [at(offing, lane + 6), at(mouth, lane + 1), at(-inward + 6, lane), at(-inward - turn, off + turn), at(-inward, off)];
  return passage([x - ahead * 10, z - aside * 10], [[x, z], [x + ahead * 18, z + aside * 18], ...round], at(-inward + 6, off)); // prettier-ignore
}
