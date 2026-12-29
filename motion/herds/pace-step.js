/**
 * How one beast of a host or of a running herd goes from pace to pace: its stride moves on by the ground it covers, whatever the pace, so a
 * change of pace is no jump to another moment of a stride; walk, trot and gallop flow into each other, into a halt and into what it does on
 * the way (a buck, a fall). It says which of its kind's cast poses show at a moment (motion/bodies/pose-mix.js). Allocates nothing; worker-safe.
 *
 * ```js
 * const step = paceStep(); // kept by each of a host
 * ```
 *
 * @level place
 * @need a rider's horse that changes from trot to gallop in the middle of a stride
 * @module
 */

import { clamp, sstep } from '../../math/numbers/scalar.js';

const UNSEEN = 0.25, // seconds without a frame, and metres gone in one for its size, after which it is simply put as it is
  LEAP = 4,
  STOPS = 0.35, // seconds from its pace to standing, and back,
  CHANGES = 0.4, // from one pace to another
  ACTS = 0.14, // into an act and out of it
  HOLDS = 1.06; // a pace is kept until its speed is this much past where the next begins

/**
 * What a beast keeps from frame to frame.
 * @returns {object}
 */
export function paceStep() {
  return {
    clock: NaN,
    travel: 0,
    phase: 0, // of its stride, in whole strides
    going: 0, // 0 standing, 1 in its pace
    pace: 0,
    from: 0, // the pace it had before, and how far it has gone over to the new one
    changed: 1,
    act: 0, // what it does on the way, how far into that it is, and how much of it shows
    along: 0,
    acting: 0,
  };
}

/**
 * A value moved towards another by no more than `most`: by the clamped difference, so it may stop a rounding short of it.
 *
 * @param {number} now
 * @param {number} to Where it goes.
 * @param {number} most
 * @returns {number}
 */
export const towards = (now, to, most) => now + clamp(to - now, -most, most);

function paceAt(speed, upTo, had) {
  const holds = had > 0 && speed < upTo[had] * HOLDS && speed > upTo[had - 1] / HOLDS;
  if (holds || (had === 0 && speed < upTo[0] * HOLDS)) return had;
  let pace = 0;
  while (pace < upTo.length - 1 && speed >= upTo[pace]) pace++;
  return pace;
}

/**
 * Brings a beast's step to this frame.
 * @param {object} step What `paceStep` gave it.
 * @param {number} clock Seconds.
 * @param {{ speed: number, travel: number, size: number, act: number, along: number }} gait What it does: metres a second, metres gone in
 *   all, its size, the number of the act it is in (-1 for none) and how far through it, 0 to 1.
 * @param {{ paces: Array<{ stride: number }>, upTo: number[], still: number }} kind Each pace's metres in a stride at size 1, the metres a
 *   second below which it is that one, and those above which a beast goes at all.
 */
export function stepPace(step, clock, gait, kind) {
  const dt = clock - step.clock,
    gone = gait.travel - step.travel,
    // told to go but held where it is, a beast stands on its feet: it would else stop with a leg in the air
    goes = gait.speed > kind.still && (gone > kind.still * dt || !(dt > 0 && dt < UNSEEN)) ? 1 : 0,
    acts = gait.act >= 0 ? 1 : 0;
  if (!(dt >= 0 && dt < UNSEEN && gone >= 0 && gone < LEAP * Math.max(1, gait.size))) {
    step.pace = paceAt(gait.speed, kind.upTo, -1);
    step.changed = 1;
    step.going = goes;
    step.acting = acts;
    step.phase = gait.travel / (kind.paces[step.pace].stride * gait.size);
  } else {
    // while it halts it keeps the pace it had: the slower ones would only flash by
    const pace = goes ? paceAt(gait.speed, kind.upTo, step.going > 0 ? step.pace : -1) : step.pace;
    if (pace !== step.pace) {
      step.from = step.pace;
      step.pace = pace;
      step.changed = step.going > 0 ? 1 - step.changed : 1;
    }
    step.changed = Math.min(1, step.changed + dt / CHANGES);
    step.going = towards(step.going, goes, dt / STOPS);
    step.acting = towards(step.acting, acts, dt / ACTS);
    const now = kind.paces[step.pace].stride,
      stride = step.changed < 1 ? kind.paces[step.from].stride + (now - kind.paces[step.from].stride) * sstep(0, 1, step.changed) : now;
    step.phase += gone / (stride * gait.size);
  }
  if (acts) {
    step.act = gait.act;
    step.along = gait.along;
  }
  step.clock = clock;
  step.travel = gait.travel;
}

/**
 * Lays the poses a beast shows now into a mix.
 * @param {object} step Its step, brought to this frame.
 * @param {{ paces: Array<{ first: number, count: number }>, acts: Array<{ first: number, count: number } | null> }} kind Its table's rows of
 *   poses.
 * @param {number} stand The pose it stands in.
 * @param {import('../bodies/pose-mix.js').PoseMix} mix
 * @param {boolean} [near=true] Near enough for its stride to go along a curve through four poses; else straight between two.
 */
export function layPace(step, kind, stand, mix, near = true) {
  mix.begin();
  const act = kind.acts[step.act],
    acting = act ? sstep(0, 1, step.acting) : 0,
    going = (1 - acting) * sstep(0, 1, step.going),
    changed = sstep(0, 1, step.changed),
    pace = kind.paces[step.pace];
  if (acting > 0) mix.row(act.first, act.count, step.along, acting, near && acting === 1);
  if (going > 0) {
    mix.loop(pace.first, pace.count, step.phase, going * changed, near && changed === 1 && acting === 0);
    if (changed < 1) mix.loop(kind.paces[step.from].first, kind.paces[step.from].count, step.phase, going * (1 - changed), false);
  }
  if (acting + going < 1) mix.add(stand, 1 - acting - going);
}

/**
 * Whether it stands quite still, all it did before gone out of it.
 * @param {object} step
 * @returns {boolean}
 */
export const standsStill = step => step.going === 0 && step.acting === 0;
