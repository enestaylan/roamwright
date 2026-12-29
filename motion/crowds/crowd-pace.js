/**
 * How a crowd's walkers go along the ways laid out for them (`crowd-routine.js`): they gather pace and slow down over a step or
 * two, round their corners, turn on their feet before they set off again (a beast goes round in a curve: motion/animals/beast-way.js), and a child runs ahead of its people and waits. All of
 * it is worked out from the clock alone, and a way takes as long as it was laid out to take.
 *
 * ```js
 * const { most } = PACING;
 * ```
 *
 * @level part
 * @need walkers who slow down before a corner and speed up after it
 * @module
 */
import { wrapRadians } from '../../math/numbers/periodic.js';
import { fraction, lerp, sstep } from '../../math/numbers/scalar.js';
import { alongCurve } from '../animals/beast-way.js';

/** How people set off, stop and turn (seconds, radians a second). */
export const PACING = Object.freeze({
  ramp: 0.8, //        to reach walking pace, and to stop from it; taken half from the walk and half from the halt beside it
  turn: 2.1, //        the mean rate at which someone standing turns round
  corner: [0.5, 0.95], // from the straight to the middle of a gentle corner, and to that of a turn back
  most: 0.45, //       the most of a leg that one of its corners takes
});

const TOUCHING = 1e-6; // seconds: two legs nearer than this in time have no halt between them

// Where along a walk someone is who sets off and stops over a while: metres walked, and their share of full pace. `gone` and `left`
// are seconds from its nominal start and to its nominal end; `a` and `b` those they take to set off and to stop (0: at full pace).
const _walk = { along: 0, share: 1 };
function walked(gone, left, speed, length, a, b) {
  if (a > 0 && gone < a / 2) {
    const s = Math.max(0, gone + a / 2);
    _walk.along = (speed * s * s) / (2 * a);
    _walk.share = s / a;
  } else if (b > 0 && left < b / 2) {
    const s = Math.max(0, left + b / 2);
    _walk.along = length - (speed * s * s) / (2 * b);
    _walk.share = s / b;
  } else {
    _walk.along = speed * gone;
    _walk.share = 1;
  }
  return _walk;
}

// The heading of someone standing at a halt: turned from the way they came to where they look, and in time to the way they go on.
function haltHeading(from, face, to, held, left) {
  const first = wrapRadians(face - from),
    then = wrapRadians(to - face);
  let a = Math.abs(first) / PACING.turn,
    b = Math.abs(then) / PACING.turn;
  const pressed = Math.min(1, (held + left) / Math.max(a + b, 1e-3));
  a = Math.max(1e-3, a * pressed);
  b = Math.max(1e-3, b * pressed);
  return from + first * sstep(0, a, held) + then * sstep(b, 0, left);
}

// The seconds from a corner's middle to the straight on either side of it.
function cornerReach(turn, before, after) {
  const [gentle, back] = PACING.corner;
  return Math.min(lerp(gentle, back, Math.abs(turn) / Math.PI), PACING.most * before, PACING.most * after);
}

// Rounds the corner from `leg` to the `next` where someone is `since` seconds past its middle (negative: before it): the curve that
// leaves the one straight and joins the other at walking pace, slower between. False where they are still on the straight.
function roundCorner(leg, next, since, at) {
  const turn = wrapRadians(next.dir - leg.dir),
    reach = cornerReach(turn, leg.tw, next.tw);
  if (!(Math.abs(since) < reach)) return false;
  const v = 0.5 + since / (2 * reach),
    into = 1 - v,
    ax = leg.dx / leg.tw,
    az = leg.dz / leg.tw,
    bx = next.dx / next.tw,
    bz = next.dz / next.tw,
    speed = Math.hypot(ax * into + bx * v, az * into + bz * v),
    full = (leg.len / leg.tw) * into + (next.len / next.tw) * v;
  at.x = next.x0 + reach * (bx * v * v - ax * into * into);
  at.z = next.z0 + reach * (bz * v * v - az * into * into);
  at.yaw = leg.dir + turn * sstep(0, 1, v);
  at.speed = speed;
  at.step = full > 0 ? speed / full : 1;
  return true;
}

/**
 * Where someone on a timed loop of legs is at `clock` seconds of it (`crowd-routine.js`, `followRoutine`).
 * @param {object} walker Its `legs` and their period `T`.
 * @param {number} clock Seconds, their phase added.
 * @param {object} at Filled with their place, heading, pace and what they do there.
 * @param {(leg: object, held: number, left: number) => number} [headAtHalt]
 * @returns {boolean} False while they are indoors.
 */
export function followLegs(walker, clock, at, headAtHalt) {
  const { legs, T: round } = walker,
    n = legs.length,
    inRound = ((clock % round) + round) % round;
  let i = n - 1;
  while (i > 0 && legs[i].t0 > inRound) i--;
  let leg = legs[i],
    next = legs[i + 1 < n ? i + 1 : 0],
    gone = inRound - leg.t0,
    left = leg.tw - gone;
  const halt = (i + 1 < n ? next.t0 : round) - leg.t0 - leg.tw; // seconds stood at its end
  if (left <= 0) {
    // at the halt: still slowing down, already setting off again, or standing
    const slowing = Math.min(PACING.ramp, halt, leg.tw) / 2,
      leaving = next.tw > 0 ? Math.min(PACING.ramp, halt, next.tw) / 2 : 0,
      held = -left - slowing,
      wait = halt + left - leaving;
    if (held >= 0 && wait > 0) {
      if (leg.hide) return false;
      if (leg.role) at.focus = leg.role;
      at.rest = leg.rest | 0;
      if (headAtHalt) at.head = headAtHalt(leg, held, wait);
      at.x = leg.x0 + leg.dx;
      at.z = leg.z0 + leg.dz;
      at.travel = leg.travel + leg.len;
      at.left = 0;
      at.yaw = leg.curve
        ? leg.curve.from + leg.curve.first + leg.curve.last
        : haltHeading(leg.dir, leg.yaw ?? leg.dir, next.tw > 0 ? next.dir : (leg.yaw ?? leg.dir), held, wait);
      return true;
    }
    if (held >= 0) {
      i = i + 1 < n ? i + 1 : 0;
      leg = next;
      next = legs[i + 1 < n ? i + 1 : 0];
      gone = -left - halt;
      left = leg.tw - gone;
    }
  }
  if (!(leg.tw > 0)) {
    at.x = leg.x0;
    at.z = leg.z0;
    at.yaw = leg.yaw ?? leg.dir;
    at.travel = leg.travel;
    return true;
  }
  const prev = legs[i > 0 ? i - 1 : n - 1],
    before = (i > 0 ? leg.t0 : round) - prev.t0 - prev.tw,
    after = (i + 1 < n ? next.t0 : round) - leg.t0 - leg.tw,
    speed = leg.len / leg.tw,
    { along, share } = walked(gone, left, speed, leg.len, Math.min(PACING.ramp, before, leg.tw), Math.min(PACING.ramp, after, leg.tw)),
    u = leg.len > 0 ? along / leg.len : 0;
  at.travel = leg.travel + along;
  if (after >= TOUCHING) at.left = leg.len - along;
  at.head = leg.low ? 1 : 0; // a step on over the pasture, still at the grass, or a walk
  if (leg.curve) {
    alongCurve(leg.curve, along, at);
    at.x += leg.x0;
    at.z += leg.z0;
    at.speed = speed * share;
    return true;
  }
  if (before < TOUCHING && prev.tw > 0 && roundCorner(prev, leg, gone, at)) return true;
  if (after < TOUCHING && next.tw > 0 && roundCorner(leg, next, -left, at)) return true;
  at.speed = speed * share;
  at.x = leg.x0 + leg.dx * u;
  at.z = leg.z0 + leg.dz * u;
  at.yaw = leg.dir;
  return true;
}

/**
 * Where someone is who walks a straight way to and fro, with a halt at each end or turning straight back.
 * @param {object} walker Its way: `sp`, `len`, `dx`, `dz`, `pathYaw`, `halt`, `haltYaw`.
 * @param {number} clock Seconds, their phase added.
 * @param {object} at Filled as by `followLegs`; it holds the way's start on entry.
 */
export function pace(walker, clock, at) {
  const { sp: speed, len } = walker,
    halt = walker.halt > 0 ? walker.halt : 0,
    walk = len / speed,
    lap = walk + halt,
    laps = Math.floor(clock / lap),
    back = laps % 2 !== 0,
    out = walker.pathYaw + (back ? Math.PI : 0),
    gone = clock - laps * lap,
    left = walk - gone,
    ramp = Math.min(PACING.ramp, halt, walk);
  let done;
  at.yaw = out;
  if (halt > 0 && -left >= ramp / 2 && gone <= lap - ramp / 2) {
    done = len;
    at.travel = (laps + 1) * len;
    at.yaw = haltHeading(out, walker.haltYaw ?? out, out + Math.PI, -left - ramp / 2, lap - ramp / 2 - gone);
    if (walker.haltYaw !== undefined) at.focus = 'talk';
  } else if (halt > 0) {
    const leaving = gone > lap - ramp / 2,
      { along, share } = leaving ? walked(gone - lap, walk, speed, len, ramp, ramp) : walked(gone, left, speed, len, ramp, ramp);
    // one who sets off a little before the lap is out is already on the way back
    done = leaving ? len - along : along;
    if (leaving) at.yaw = out + Math.PI;
    at.travel = laps * len + (leaving ? len + along : along);
    at.speed = speed * share;
  } else {
    // straight back: slower and slower to the end of the way, round, and off again
    const reach = Math.min(PACING.corner[1], PACING.most * walk),
      late = left < reach,
      since = late ? -left : gone;
    done = speed * gone;
    at.travel = laps * len + done;
    at.speed = speed;
    if (Math.abs(since) < reach) {
      const v = 0.5 + since / (2 * reach),
        short = speed * reach * (v * v + (1 - v) * (1 - v));
      done = late ? len - short : short;
      at.yaw = out + Math.PI * (sstep(0, 1, v) - (late ? 0 : 1));
      at.step = Math.abs(1 - 2 * v);
      at.speed = speed * at.step;
    }
  }
  const u = (back ? len - done : done) / len;
  at.x += walker.dx * u;
  at.z += walker.dz * u;
}

const _dash = { rate: 1 };
const DASH = { every: [9, 7], quick: 1.1 }; // seconds from one run ahead to the next, and seconds gained in one of running

/**
 * The clock of one who runs ahead of those they go with, up to `dash` seconds of the way, and lets them catch up. Their place on
 * the way is read by this clock instead of the crowd's, so that they stop where the others stop and turn where they turn.
 * @param {{ dash: number, ph: number }} walker
 * @param {number} t Clock seconds.
 * @returns {number} Seconds; `dashedRate()` then tells how fast it runs.
 */
export function dashedClock(walker, t) {
  const every = DASH.every[0] + DASH.every[1] * fraction(walker.ph * 0.37),
    u = t / every + fraction(walker.ph * 0.61),
    slot = Math.floor(u),
    s = (u - slot) * every,
    ahead = walker.dash * (0.45 + 0.55 * fraction(Math.sin(slot * 12.9898 + walker.ph * 78.233) * 43758.5453)),
    runs = ahead / DASH.quick,
    running = s < runs,
    span = running ? runs : every - runs,
    x = running ? s / runs : (s - runs) / span,
    slope = (6 * x * (1 - x) * ahead) / span,
    lead = ahead * x * x * (3 - 2 * x);
  _dash.rate = running ? 1 + slope : 1 - slope;
  return t + (running ? lead : ahead - lead);
}

/**
 * How fast the clock `dashedClock` last gave runs against the crowd's.
 * @returns {number} 1 is the crowd's own pace: over it as they run ahead, under it as they dawdle.
 */
export function dashedRate() {
  return _dash.rate;
}
