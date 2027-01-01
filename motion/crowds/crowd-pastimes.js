/**
 * What a crowd's people do with their hands as they rest or stand: a member's `at` (`read`, `write`, `type`, `eat`, `listen`, `chat`) laid over how they rest, and
 * where the thing they do it with is by then, for whoever draws it (rendering/people/things-at-hand.js).
 *
 * @level part
 * @module
 */
import { poseHands, thingOf } from '../people/pastimes.js';
import { talkResting } from '../people/crowd-idle.js';
import { CROWD_CHEST } from '../../geometry/people/crowd-weld.js';
import { CHEST_AT, HAND_R } from '../../geometry/bodies/figure-bones.js';

const TABLE = 0.745, // metres: the top the places are told for (pastime-places.js)
  SEEN_FROM = 0.4; // how far one is into it when the thing is out of the bag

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
  if (!handsFree || (doing <= 0 && at !== 'piano') || member.settled < 1) return null;
  if (at === 'chat') {
    talkResting(body, member, now.t, true, doing);
    return null;
  }
  now.table = table > 0;
  now.share = doing;
  return poseHands(body, focus, at, now) && doing > SEEN_FROM ? thingOf(body, focus, at, now) : null;
}

/**
 * Notes where a member's thing is, in their own frame as they are drawn: `lays.kind`, and `lays.m`, its three axes and its place; `lays.also` and `lays.n` of the pen or fork in the hand besides.
 *
 * @param {import('./crowd-figure.js').CrowdFigure} member Its `lays` is written.
 * @param {?object} held Of `passTime`: the `thing` before them (its `kind`; its `place` in the member's own frame, or `trunk`, the same in the chest's, with `tilt`, the radians its far edge is raised, or how it is
 *   `hung` on the right hand) and what they have in that hand `also`.
 * @param {ArrayLike<number>} posed The bones, twelve numbers each (`walkBones`).
 * @param {number} scale How large they are drawn: a table is as high for everybody.
 * @returns {void}
 */
export function layThing(member, held, posed, scale) {
  const { lays } = member;
  if (!held?.thing && !held?.also) {
    if (lays) lays.kind = lays.also = '';
    return;
  }
  const now = lays ?? (member.lays = { kind: '', m: new Float64Array(12), also: '', n: new Float64Array(12) }),
    { thing, also } = held;
  now.kind = thing?.kind ?? '';
  now.also = also?.kind ?? '';
  if (also) hang(now.n, posed, (also.chest ? CROWD_CHEST : HAND_R) * 12, also.chest ?? also.hung);
  if (!thing) return;
  const { trunk, place, tilt = 0, hung } = thing;
  if (thing.chest) hang(now.m, posed, CROWD_CHEST * 12, thing.chest);
  else if (hung) hang(now.m, posed, HAND_R * 12, hung);
  else if (trunk) write(now.m, posed, CROWD_CHEST * 12, trunk[0], trunk[1] - CHEST_AT, trunk[2], tilt);
  else {
    const [x, y, z] = place;
    write(now.m, UPRIGHT, 0, x, member.table > 0 ? (member.table + y - TABLE) / scale : y, z, tilt);
  }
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

// What hangs in a bone's frame `f`, by its own axes and place in that; mirrored in x likewise.
function hang(m, f, o, own) {
  for (let k = 0; k < 3; k++) {
    const flip = k ? 1 : -1;
    for (let n = 0; n < 12; n += 3)
      m[n + k] =
        (n ? flip : -flip) * (f[o + k] * own[n] + f[o + 3 + k] * own[n + 1] + f[o + 6 + k] * own[n + 2] + (n === 9 ? f[o + 9 + k] : 0));
  }
}
