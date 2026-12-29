/**
 * What a crowd's people do with their hands as they rest or stand: a member's `at` (`read`, `write`, `type`, `eat`, `listen`, `chat`) laid over how they rest, and
 * where the thing they do it with is by then, for whoever draws it (rendering/people/things-at-hand.js).
 *
 * @level part
 * @module
 */
import { poseHands, thingOf } from '../people/pastimes.js';
import { talkResting } from '../people/crowd-idle.js';
import { CHEST, CHEST_AT, HAND_R } from '../../geometry/bodies/figure-bones.js';

const TABLE = 0.745, // metres: the top the places are told for (pastime-places.js)
  SEEN_FROM = 0.4, // how far one is into it when the thing is out of the bag
  IN_HAND = [0, -0.095, 0.035]; // the middle of a closed hand, from its wrist

/**
 * Sets the hands of a member to what they are at.
 *
 * @param {import('../../geometry/bodies/skeleton.js').Body} body As it rests or stands.
 * @param {import('./crowd-figure.js').CrowdFigure} member Its `at` is what they do, `doing` how far they are into it, 0 to 1, and `table` the height of the one before them, metres.
 * @param {string} focus How they rest. @param {object} now As for `poseHands`: its `table` and `share` are set here.
 * @param {boolean} handsFree Whether they carry nothing.
 * @returns {?object} The thing they have before them (`thingOf`), or null.
 */
export function passTime(body, member, focus, now, handsFree) {
  const { at, table, doing } = member;
  if (!handsFree || doing <= 0 || member.settled < 1) return null;
  if (at === 'chat') {
    talkResting(body, member, now.t, true, doing);
    return null;
  }
  now.table = table > 0;
  now.share = doing;
  return poseHands(body, focus, at, now) && doing > SEEN_FROM ? thingOf(body, focus, at, now) : null;
}

/**
 * Notes where a member's thing is, in their own frame as they are drawn: `lays.kind`, and `lays.m`, its three axes and its place.
 *
 * @param {import('./crowd-figure.js').CrowdFigure} member Its `lays` is written.
 * @param {?object} thing Of `passTime`: its `kind`; its `place` in the member's own frame, or `trunk`, the same in the chest's, or neither where the right hand holds it; `tilt`, radians its far edge is raised.
 * @param {ArrayLike<number>} posed The bones, twelve numbers each (`walkBones`).
 * @param {number} scale How large they are drawn: a table is as high for everybody.
 * @returns {void}
 */
export function layThing(member, thing, posed, scale) {
  if (!thing) {
    if (member.lays) member.lays.kind = '';
    return;
  }
  const lays = (member.lays ??= { kind: '', m: new Float64Array(12) }),
    { m } = lays,
    { kind, trunk, place, tilt = 0 } = thing;
  lays.kind = kind;
  if (place) {
    const [x, y, z] = place,
      high = member.table > 0 ? (member.table + y - TABLE) / scale : y;
    return write(m, UPRIGHT, 0, x, high, z, tilt);
  }
  if (trunk) return write(m, posed, CHEST * 12, trunk[0], trunk[1] - CHEST_AT, trunk[2], tilt);
  write(m, posed, HAND_R * 12, ...IN_HAND, tilt);
}

const UPRIGHT = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];

// A place in a frame `f`, turned by `tilt` towards the reader; mirrored in x, as people are drawn (crowd-pose.js).
function write(m, f, o, x, y, z, tilt) {
  const c = Math.cos(tilt),
    s = Math.sin(tilt);
  for (let k = 0; k < 3; k++) {
    const flip = k ? 1 : -1;
    m[k] = -flip * f[o + k];
    m[3 + k] = flip * (c * f[o + 3 + k] - s * f[o + 6 + k]);
    m[6 + k] = flip * (s * f[o + 3 + k] + c * f[o + 6 + k]);
    m[9 + k] = flip * (f[o + 9 + k] + x * f[o + k] + y * f[o + 3 + k] + z * f[o + 6 + k]);
  }
}
