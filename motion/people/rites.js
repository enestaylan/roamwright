/**
 * What a gathering does together, all at the same moment: the rounds of a prayer, a congregation that stands to sing and sits to hear, a class that bows. Each rite is a round of ways of
 * holding oneself, so many seconds of each; who keeps it goes from one to the next by the ways between them, up over the feet and down onto the knees, with no jump. Everybody has
 * the time from one clock, and is a breath early or late by a draw of their own.
 *
 * ```js
 * import { bindBody } from 'roamwright/geometry/bodies/skeleton.js';
 * import { ritePose, restsInRite } from 'roamwright/motion/people/rites.js';
 *
 * const body = bindBody(),
 *   now = { t: 40, own: 0.4, rest: 0, shift: 0 };
 * ritePose(body, 'prostrations', 40, now); // forty seconds into it
 * restsInRite('prostrations', 40); // whether one may join or leave without a jump just then
 * ```
 *
 * @level part
 * @need people at prayer, a congregation, a class that bows together
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { keepPose, mixOnFeet } from '../bodies/kept-pose.js';
import { restPose } from './pastimes.js';
import { settlePose, standsBefore } from './settling-down.js';

/**
 * @typedef {object} Rite
 * @property {string} rest How they rest who keep it, between and after: `heels`, or `sit` on a chair or a bench.
 * @property {[string, number][]} steps The round: a way of `REST_WAYS`, or `upright`, and how many seconds until the next, the way there with them. A round has its own `rest` in it at least once.
 */

/** By name. A world adds its own. @type {Record<string, Rite>} */
export const RITES = {
  // stand, bow, stand, the forehead to the ground twice; and that again, before one sits a while
  prostrations: {
    rest: 'heels',
    steps: [
      ...[['upright', 14], ['bow', 5], ['upright', 3.5], ['low', 7], ['heels', 3], ['low', 5.5]],
      ...[['upright', 13], ['bow', 5], ['upright', 3.5], ['low', 7], ['heels', 3], ['low', 5.5], ['heels', 15]],
    ],
  },
  // up to sing, down to hear
  congregation: { rest: 'sit', steps: [['sit', 50], ['upright', 45], ['sit', 80], ['upright', 25]] },
  // on their knees along the edge of a mat or before a guest: down with the hands before them, and up
  bows: { rest: 'heels', steps: [['heels', 9], ['low', 4.5], ['heels', 6], ['low', 4.5]] },
}; // prettier-ignore

const ON_FEET = new Set(['upright', 'bow']),
  TAKES = 1.3, // seconds from one way to the next,
  RISES = 1.9, // and down from the feet onto the knees or a seat, or up
  LAG = 0.7, // seconds between the first and the last of them
  rounds = new WeakMap();

// The ways between two: whoever goes to the ground stands upright first, and comes down to how they rest.
function between(from, to, rest) {
  const isUp = ON_FEET.has(from);
  if (isUp === ON_FEET.has(to)) return [from, to];
  const ways = isUp ? [from, 'upright', rest, to] : [from, rest, 'upright', to];
  return ways.filter((way, i) => way !== ways[i - 1]);
}

const takes = (from, to) => (ON_FEET.has(from) === ON_FEET.has(to) ? TAKES : RISES);

function roundOf(name) {
  const rite = RITES[name];
  if (!rite) throw new RangeError(`rites: there is no "${name}"${nearestWord(name, Object.keys(RITES))}`);
  let round = rounds.get(rite);
  if (round) return round;
  const legs = []; // from one way to the next, and when
  let at = 0;
  rite.steps.forEach(([to, seconds], i) => {
    const ways = between(rite.steps.at(i - 1)[0], to, rite.rest);
    let since = at;
    for (let n = 1; n < ways.length; n++) {
      const long = takes(ways[n - 1], ways[n]);
      legs.push({ from: ways[n - 1], to: ways[n], at: since, long });
      since += long;
    }
    at += seconds;
    if (since > at + 1e-9) throw new RangeError(`rites: "${name}" has ${seconds} s for ${ways.join(', ')}, which takes ${(since - at + seconds).toFixed(1)} s`);
  }); // prettier-ignore
  rounds.set(rite, (round = { rest: rite.rest, legs, long: at }));
  return round;
}

// Which leg of the round it is, and how far along it.
const _now = { leg: null, share: 0 };
function legAt({ legs, long }, seconds) {
  const at = ((seconds % long) + long) % long;
  let n = legs.length - 1;
  while (n > 0 && legs[n].at > at) n--;
  _now.leg = legs[n];
  _now.share = Math.min(1, (at - legs[n].at) / legs[n].long);
  return _now;
}

/**
 * Whether all who keep a rite are at rest just then, as one sits who does not keep it: the moment to join it, or to leave.
 *
 * @param {string} name One of `RITES`.
 * @param {number} seconds Into it, by the clock they all have.
 * @returns {boolean}
 * @throws {RangeError} Where there is no such rite.
 */
export function restsInRite(name, seconds) {
  const round = roundOf(name),
    { leg, share } = legAt(round, seconds);
  if (leg.to !== round.rest || share < 1) return false;
  // (nor is anybody still on the way, or on it already)
  const early = legAt(round, seconds - LAG);
  return early.leg === leg && early.share >= 1;
}

/**
 * How long a round of a rite is.
 *
 * @param {string} name One of `RITES`.
 * @returns {number} Seconds.
 */
export const riteLong = name => roundOf(name).long;

// One of the ways, whole. On their feet they stand where they stood before they came down.
function hold(body, way, rest, now) {
  restPose(body, way, now);
  if (ON_FEET.has(way)) body.root.position.z += standsBefore(rest);
}

/**
 * Poses a body at its moment of a rite.
 *
 * @param {import('../../geometry/bodies/skeleton.js').Body} body All of it is set but the fingers; over the spot where it rests.
 * @param {string} name One of `RITES`.
 * @param {number} seconds Into it, by the clock they all have.
 * @param {Parameters<typeof restPose>[2]} now As for `restPose`; `own` also says how early or late they are.
 * @returns {void}
 * @throws {RangeError} Where there is no such rite.
 */
export function ritePose(body, name, seconds, now) {
  const round = roundOf(name),
    { leg, share } = legAt(round, seconds - LAG * now.own),
    { from, to } = leg,
    { rest } = round;
  if (share >= 1) return hold(body, to, rest, now);
  if (ON_FEET.has(from) !== ON_FEET.has(to)) {
    const down = ON_FEET.has(from) ? share : 1 - share;
    restPose(body, 'upright', now);
    if (down <= 0) return hold(body, 'upright', rest, now);
    return settlePose(body, rest, down, now);
  }
  hold(body, from, rest, now);
  const was = keepPose(body, 'rite');
  hold(body, to, rest, now);
  mixOnFeet(was, body, sstep(0, 1, share));
}
