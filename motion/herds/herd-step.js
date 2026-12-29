/**
 * How one beast of a herd goes from act to act: its stride moves on by the ground it really covers; a slow step is a short one; walking,
 * standing, grazing and lying flow into each other; and it bends into its way, the forehand first. It says which of its kind's cast poses its
 * body shows at a moment (motion/bodies/pose-mix.js); its legs go by their own feet (motion/animals/herd-feet.js). Allocates nothing; worker-safe.
 *
 * ```js
 * const step = herdStep(); // kept by each beast
 * ```
 *
 * @level place
 * @need a cow that goes from grazing to walking to lying down with no jump between
 * @module
 */

import { wrapRadians } from '../../math/numbers/periodic.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { blinkAt } from '../animals/creature-eyes.js';
import { earHears } from '../animals/creature-face.js';
import { herdFeet, plantFeet, stepFeet } from '../animals/herd-feet.js';
import { towards } from './pace-step.js';
import { GRAVITY } from '../physics/free-fall.js';

const UNSEEN = 0.25, // seconds without a frame, and metres gone in one for its size, after which it is simply put as it is
  LEAP = 1.2,
  SETS_OFF = 0.45, // the fewest seconds from standing to its full stride, and back
  NOSE = 0.8, // from a walk with its head up to one with the nose at the grass
  HEAD = 0.6, // the fewest seconds for a head to go all the way down or up
  TURNS_TO = 0.6, // from one way of resting to another
  SHORTEST = 0.3, // of its full stride, the least by which the ground it covers is reckoned
  NOSING = 0.86, // how low a grazing beast keeps its head from one patch to the next
  BENDS = 4.5, // per second: how soon the forehand is bent into a turn,
  FOLLOWS = 2.2, // and the quarters after it,
  BENT = 0.42, // and how far each at the most, radians for each leg's length along the body
  SLOW = 0.3, // the least pace a turn is reckoned by, against the leg's length: on the spot it would be endless
  LETS_GO = 0.25, // how far down a beast is, that lies or sits down, when its legs no more go by their feet
  UNEVEN = 0.045, // how much longer or shorter one stride is than another,
  UNTIMELY = 0.016; // and how much sooner or later a foot falls, in strides

/**
 * What a beast keeps from frame to frame.
 * @returns {object}
 */
export function herdStep() {
  return {
    x: NaN,
    z: 0,
    clock: 0,
    phase: 0, // of its stride, in whole strides
    share: 0, // of its full stride: 0 standing
    low: 0, // how far it walks with its nose at the grass
    head: 0, // how far down it is at a halt, or how far lain down
    rest: 0, // which way of resting,
    left: 0, // which it had before, and how far down it was in that,
    leftHead: 0,
    turned: 1, // and how far it has gone over to the new one
    yaw: NaN, // which way it faced,
    fore: 0, // how it is bent before its middle and behind it, radians for each unit along its body,
    aft: 0,
    own: 1, // how far its legs go by their own feet: not as it lies
    seed: 0,
    feet: null, // of a kind that has them
  };
}

/**
 * Brings a beast's step to this frame.
 * @param {object} step What `herdStep` gave it.
 * @param {{ x: number, z: number, s: number, ry: number }} place Where it stands now, metres, its size, and which way it faces, radians.
 * @param {{ clock: number, speed: number, travel: number, head: number, rest: number, left?: number }} gait What it does: seconds, metres a
 *   second, metres walked in all, how far its head is down (0 to 1), which of its kind's rests that is, and the metres to its next halt.
 * @param {{ stride: number, pace: number, quick: boolean, feet: import('../animals/herd-feet.js').HerdWalk | null, stands: boolean[] }} kind Metres
 *   in a stride of its cast walk at size 1, that walk's metres a second, whether its head goes as fast as it is told (a pecking bird's),
 *   what its feet do in that walk, and in which of its rests it stands on them.
 */
export function stepOn(step, place, gait, kind) {
  const dt = gait.clock - step.clock,
    gone = Math.hypot(place.x - step.x, place.z - step.z),
    // told to walk but held where it is, a beast stands on its feet: it would else stop with a leg in the air
    made = dt > 0 && dt < UNSEEN && gone >= 0 ? Math.min(gait.speed, gone / dt) : gait.speed, // one never placed has gone nowhere yet
    full = strideShare(made, kind.pace),
    nosing = gait.speed > 0 && gait.head > 0.5 ? 1 : 0,
    stride = kind.stride * place.s * (1 + UNEVEN * Math.sin(step.phase * 2.3 + step.seed) * Math.sin(step.phase * 0.9 + step.seed * 3)),
    fresh = !(dt >= 0 && dt < UNSEEN && gone < LEAP * Math.max(1, place.s)),
    rest = gait.rest | 0;
  if (fresh) {
    step.seed = Math.abs(place.x * 12.9898 + place.z * 78.233) % 97;
    step.phase = gait.travel / stride;
    step.share = strideShare(gait.speed, kind.pace);
    step.low = nosing;
    step.head = gait.head;
    step.rest = rest;
    step.turned = 1;
  } else {
    // it sets off with a hind foot
    if (kind.feet && step.share === 0 && full > 0) step.phase = setsOff(kind.feet, step.seed % 2 > 1 ? 3 : 2);
    if (dt > 0) step.share = towards(step.share, full, dt / SETS_OFF);
    step.phase += gone / (stride * Math.max(SHORTEST, step.share));
    step.low = step.share < 0.05 ? nosing : towards(step.low, nosing, dt / NOSE);
    if (rest !== step.rest) {
      step.left = step.rest;
      step.leftHead = step.head;
      step.rest = rest;
      step.head = gait.head;
      step.turned = 0;
    }
    step.turned = Math.min(1, step.turned + dt / TURNS_TO);
    step.head = kind.quick ? gait.head : towards(step.head, gait.head, dt / HEAD);
  }
  let turning = 0;
  if (kind.feet) {
    turning = fresh || !(dt > 0) ? 0 : wrapRadians(place.ry - step.yaw) / dt;
    bendInto(step, turning, fresh ? Infinity : dt, made / place.s, kind.feet.high);
    step.own = 1;
    for (let i = 0; i < 2; i++) {
      const [act, down, part] = i ? [step.left, step.leftHead, 1 - step.turned] : [step.rest, step.head, step.turned];
      if (!kind.stands[act]) step.own -= part * sstep(0, LETS_GO, down) * (1 - step.share);
    }
    walkOn(step, place, fresh, dt, gone, turning, gait.left ?? Infinity, kind);
  }
  step.x = place.x;
  step.z = place.z;
  step.yaw = place.ry;
  step.clock = gait.clock;
}

// Where in its stride a foot is about to be lifted.
const setsOff = ({ falls, duty }, foot) => falls[foot] + duty[foot >> 1] - 0.03;

// Bends it into its way: as sharply as that turns, the forehand sooner than the quarters.
function bendInto(step, turning, dt, pace, high) {
  const most = BENT / high,
    into = clamp(turning / Math.max(pace, SLOW * Math.sqrt(GRAVITY * high)), -most, most);
  step.fore += (into - step.fore) * Math.min(1, dt * BENDS);
  step.aft += (step.fore - step.aft) * Math.min(1, dt * FOLLOWS);
}

const _body = { x: 0, z: 0, yaw: 0, s: 1, fore: 0, aft: 0 },
  _gait = { dt: 0, gone: 0, share: 0, phase: 0, turning: 0, left: Infinity };
function walkOn(step, place, fresh, dt, gone, turning, left, kind) {
  _body.x = place.x;
  _body.z = place.z;
  _body.yaw = place.ry;
  _body.s = place.s;
  _body.fore = step.fore;
  _body.aft = step.aft;
  if (fresh || !step.feet) return plantFeet((step.feet ??= herdFeet()), _body, kind.feet);
  if (!(dt > 0)) return;
  _gait.dt = dt;
  _gait.gone = gone;
  _gait.share = step.share;
  _gait.phase = step.phase + UNTIMELY * Math.sin(step.phase * 1.7 + step.seed * 2);
  _gait.turning = turning;
  _gait.left = left;
  stepFeet(step.feet, _body, _gait, kind);
}

/**
 * How long a step is at a pace, against the step its walk was cast at: a slow walk is a shorter one as well as a slower.
 * @param {number} speed Metres a second.
 * @param {number} pace The cast walk's.
 * @returns {number} 0 to 1.
 */
function strideShare(speed, pace) {
  return speed > 0 ? Math.min(1, Math.sqrt(speed / pace)) : 0;
}

/**
 * Lays the poses a beast shows now into a mix.
 * @param {object} step Its step, brought to this frame.
 * @param {{ rests: Array<[number, number]>, walk: [number, number], shut?: Int16Array, hears?: Int16Array }} rows Its table's rows of poses, each `[first, count]`: the ways it
 *   rests from standing to the full of each, and the stride. Going on with its nose at the grass its body is as it grazes, and only its legs walk. `shut`: each
 *   pose's twin with its eyes shut, where it has one, and `hears`: its twin with its head and its ears turned to something it hears (animal-herd-cast.js).
 * @param {import('../bodies/pose-mix.js').PoseMix} mix
 * @param {boolean} [quick=false] Its head's own curve stands as it is told (a pecking bird).
 */
export function layStep(step, rows, mix, quick = false) {
  mix.begin();
  layBody(step, rows, mix, quick);
  const hears = rows.hears ? earHears(step.clock, step.seed % 1, 0) : 0;
  if (hears > 0) mix.turnOver(rows.hears, hears);
  const shut = rows.shut ? blinkAt(step.clock, step.seed % 1, 0.5) : 0;
  if (shut > 0) mix.turnOver(rows.shut, shut);
}

function layBody(step, rows, mix, quick) {
  const share = rows.walk[1] ? step.share : 0,
    low = sstep(0, 1, step.low);
  if (share > 0) {
    if (low < 1) mix.loop(rows.walk[0], rows.walk[1], step.phase, share * (1 - low), low === 0);
    if (low > 0) mix.row(rows.rests[0][0], rows.rests[0][1], NOSING, share * low, false);
  }
  if (share === 1) return;
  const turned = share ? 1 : sstep(0, 1, step.turned),
    curved = share === 0 && turned === 1,
    rest = rows.rests[step.rest] ?? rows.rests[0];
  mix.row(rest[0], rest[1], quick ? step.head : sstep(0, 1, step.head), (1 - share) * turned, curved);
  if (turned === 1) return;
  const left = rows.rests[step.left] ?? rows.rests[0];
  mix.row(left[0], left[1], quick ? step.leftHead : sstep(0, 1, step.leftHead), 1 - turned, false);
}
