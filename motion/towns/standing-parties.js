/**
 * Who stands about before something to see, as they came: one alone, friends side by side of whom one takes a picture, a few in a ring who talk and have
 * their backs to it, two heads together before a raised telephone, somebody lost in theirs. No row of people who all look one way. Each keeps
 * looking about: at the sight, at whoever they are with, down the street.
 *
 * ```js
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { lookAbout, standingParty } from 'roamwright/motion/towns/standing-parties.js';
 *
 * const random = mulberry32(3),
 *   party = standingParty({ x: 0, z: 0, sight: { x: 0, z: 60, up: 40 } }, { random }), // places and roles, for `createOpenWalkers`' figures
 *   onlyTalk = standingParty({ x: 8, z: 0, sight: { x: 0, z: 60, up: 40 } }, { random, parties: [{ share: 1, many: [2, 4], stand: 'ring', roles: { talk: 1 } }] });
 * lookAbout(party[0], 12.5, 0.016); // once a frame for each
 * ```
 *
 * @level place
 * @need a crowd that stands before a sight in small parties, not in rows that all face it
 * @module
 */
import { wrapRadians } from '../../math/numbers/periodic.js';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { drawnOf } from '../../math/numbers/random.js';
import { drawOf } from '../bodies/wander.js';
import { createGaze, leadGaze } from './street-gaze.js';

/**
 * A way a few people stand together.
 * @typedef {object} StandingParty
 * @property {number} share How often it is met beside the others.
 * @property {number[]} many From how many to how many they are.
 * @property {'abreast' | 'ring' | 'huddle' | 'posing' | 'any'} stand Side by side before the sight; in a ring, facing one another; close together with their backs to it, for a picture of
 *   themselves; one with the telephone and the others before the sight, looking at them; or each whichever way.
 * @property {Record<string, number>} roles What each does, with how often: the crowd's own words (`wait`, `talk`, `phone`, `snap`).
 * @property {string} [first] What the first of them does whatever the others do. @property {string} [manner] And how (`SNAP_MANNERS`, crowds/crowd-today-poses.js).
 */

/** The parties of a square full of visitors. @type {readonly StandingParty[]} */
export const PARTIES = Object.freeze([
  { share: 0.27, many: [1, 4], stand: 'abreast', roles: { wait: 0.72, snap: 0.28 } },
  { share: 0.27, many: [2, 5], stand: 'ring', roles: { talk: 0.8, phone: 0.12, wait: 0.08 } },
  { share: 0.12, many: [2, 3], stand: 'huddle', roles: { wait: 1 }, first: 'snap', manner: 'high' },
  { share: 0.12, many: [2, 5], stand: 'posing', roles: { wait: 1 }, first: 'snap' },
  { share: 0.1, many: [1, 2], stand: 'any', roles: { phone: 1 } },
  { share: 0.12, many: [1, 2], stand: 'any', roles: { wait: 1 } },
]);

const APART = 0.58, // metres from one to the next side by side,
  CLOSE = 0.42, //   heads together,
  RING = 0.3, //   and in a ring, where each needs so much of its length for the elbows
  POSES = [2, 3.1], // metres from who takes the picture to whom it is of
  STAYS = [3.5, 9], // seconds one looks at the same thing
  KNEELS = 0.16, // of those who photograph others, how many do so from a knee
  UP = 0.75; // the most a head is laid back, radians

// Each way to stand: where the k-th of `count` has their feet, ahead towards the sight and aside, metres, and which way they face from there, radians.
const STANDS = {
  abreast: (k, count, random) => [
    (random() - 0.5) * 0.5,
    (k - (count - 1) / 2) * APART * lerp(0.95, 1.3, random()),
    (random() - 0.5) * 0.7,
  ],
  ring(k, count, random) {
    const angle = ((k + 0.24 * (random() - 0.5)) / count) * TAU + 0.6,
      wide = Math.max(0.42, RING * count * 0.62);
    return [Math.cos(angle) * wide, Math.sin(angle) * wide, angle + Math.PI + (random() - 0.5) * 0.5];
  },
  huddle: (k, count, random) => [k ? 0.1 : 0, (k - (count - 1) / 2) * CLOSE, Math.PI + (random() - 0.5) * 0.2],
  posing(k, count, random) {
    if (!k) return [0, 0, 0];
    return [lerp(...POSES, 0.5) + 0.2 * random(), (k - count / 2) * CLOSE * 1.2, Math.PI + (random() - 0.5) * 0.35];
  },
  any: (k, count, random) => [k * 0.3, k * 0.9, random() * TAU],
};

/** The words for `stand` of a {@link StandingParty}. */
export const PARTY_STANDS = Object.freeze(Object.keys(STANDS));

/**
 * One party.
 *
 * @param {{ x: number, z: number, sight: { x: number, z: number, up?: number } }} place Where they stand, metres; what is to be seen from there and how many metres `up` one looks at it.
 * @param {object} o
 * @param {() => number} o.random Gives the next number from 0 to 1.
 * @param {readonly StandingParty[]} [o.parties] The ways to stand.
 * @returns {{ x: number, z: number, yaw: number, role: string, manner?: string, gaze: object, looks: number[][], own: number, home: number }[]} Each one's place, the way they face and
 *   what they do; `looks` is what they look at by turns, `[yaw, pitch]` from where they face, for {@link lookAbout}; `home` is one for them all, so that they go home together.
 */
export function standingParty({ x, z, sight }, { random, parties = PARTIES }) {
  let left = random() * parties.reduce((sum, { share }) => sum + share, 0);
  const party = parties.find(({ share }) => (left -= share) <= 0) ?? parties[0],
    { many, stand, roles, first, manner } = party,
    place = STANDS[stand];
  if (!place) throw new RangeError(`standingParty: stand is one of ${PARTY_STANDS.join(', ')} (it is ${stand})`);
  const count = Math.round(lerp(many[0] - 0.49, many[1] + 0.49, random())),
    toSight = Math.atan2(sight.x - x, sight.z - z),
    [sin, cos] = [Math.sin(toSight), Math.cos(toSight)],
    home = random(),
    stood = Array.from({ length: count }, (_, k) => {
      const [ahead, aside, turned] = place(k, count, random);
      return { x: x + sin * ahead + cos * aside, z: z + cos * ahead - sin * aside, yaw: toSight + turned };
    });
  return stood.map((one, k) => {
    const role = k === 0 && first ? first : drawnOf(roles, random()),
      off = Math.hypot(sight.x - one.x, sight.z - one.z),
      up = -clamp(Math.atan2(sight.up ?? 0, off) * 0.7, 0, UP),
      atSight = [wrapRadians(Math.atan2(sight.x - one.x, sight.z - one.z) - one.yaw), up],
      friends = stood
        .filter(other => other !== one)
        .map(other => [wrapRadians(Math.atan2(other.x - one.x, other.z - one.z) - one.yaw), 0.03])
        .filter(([yaw]) => Math.abs(yaw) < 1.7),
      // who has their back to it does not look over their shoulder for it
      looks = [...(Math.abs(atSight[0]) < 1.3 ? [atSight, atSight] : []), ...friends.slice(0, 2), [(random() - 0.5) * 1.8, 0.04]],
      way = stand === 'posing' && !k && random() < KNEELS ? 'knee' : k === 0 ? manner : undefined;
    // who takes a picture holds it to what it is of
    if (role === 'snap') looks.splice(0, looks.length, [0, stand === 'posing' ? up * 0.3 : stand === 'huddle' ? -0.2 : up]);
    return { ...one, role, ...(way && { manner: way }), gaze: createGaze(), looks, own: random() * 40, home };
  });
}

/**
 * Leads the eyes of one who stands from one thing to the next.
 *
 * @param {{ gaze: object, looks: number[][], own: number }} one As {@link standingParty} gives them: their record of where they look, what they look at by turns, and what tells them from others.
 * @param {number} seconds The clock.
 * @param {number} dt Seconds since the last step.
 */
export function lookAbout({ gaze, looks, own }, seconds, dt) {
  const slot = Math.floor(seconds / lerp(...STAYS, drawOf(own, 2.3)) + own),
    [yaw, pitch] = looks[Math.floor(drawOf(slot, own) * looks.length) % looks.length];
  leadGaze(gaze, 0.95, yaw, pitch, dt);
}
