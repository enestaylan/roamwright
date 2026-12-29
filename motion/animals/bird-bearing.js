/**
 * How a bird that is a figure of its own bears itself (rendering/animals/bird-figure.js): it stands and looks about in quick turns of its head, pecks or preens now and then, walks when it is
 * moved slowly and bounds when it is moved fast, springs up and comes down when its pose is changed to flight and back, beats and glides as it flies, and opens its bill as it speaks.
 *
 * ```js
 * const raven = createBirdFigure({ kind: 'raven', height: 0.6, material });
 * birdBearing({ ...raven, pose: 'perch', seed: 0.3 }, {}, dt, seconds); // each frame
 * ```
 *
 * @level part
 * @need a perched bird to look about, preen and call
 * @module
 */

import { hashNumber } from '../../math/numbers/random.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { wingbeat } from '../../geometry/animals/bird-kinds.js';
import {
  flapPose,
  glidePose,
  landPose,
  landSeconds,
  lookPose,
  mixPoses,
  peckPose,
  preenPose,
  risePose,
  riseSeconds,
  strideOf,
  walkPose,
} from './bird-gaits.js';
import { POSE, poseBird } from './bird-pose.js';

const LOOK = { yaw: 1.15, pitch: [-0.35, 0.25], tilt: 0.34, snap: 15, hold: [0.5, 2.7] },
  WALKS = 0.04, // metres a second, of a bird of living size, from which it walks
  BOUNDS = 1.1, // and from which it bounds
  BOUND = { time: 0.42, rise: 0.3 }, // a bound's seconds, and its height as a share of the bird's
  CROAK = { rate: 6.5, nod: 0.16, gape: 0.34 },
  JUMP = 8; // metres in a frame that is no way gone but a place set anew

const blank = () => new Float32Array(POSE.count);
const roll = (seed, n, k) => hashNumber(seed * 61.3 + n * 7.31 + k * 0.173);
const _a = blank(),
  _b = blank();

/**
 * What a figure keeps of its bearing from frame to frame.
 *
 * @returns {object} A new record.
 */
export const birdBearingState = () => ({
  pose: blank(), // as it is drawn now
  look: [0, 0, 0],
  to: [0, 0, 0],
  low: 0,
  toLow: 0,
  next: 0,
  n: 0,
  act: null, // what it does beside looking: 'peck' or 'preen', since when and for how long
  since: -9,
  takes: 0,
  phase: 0, // of its walk
  x: NaN,
  z: NaN,
  going: 0, // how fast it goes over the ground now, metres a second at its own size
  aloft: null, // whether it flies; null before the first frame
  turned: -9, // when it last left the ground or came down
});

const shift = (frame, pose, y) => {
  pose[POSE.y] += y;
  pose[POSE.headY] += y;
  pose[POSE.leg + 1] += y;
  pose[POSE.leg + 7] += y;
};

/**
 * How a bird bears itself in a frame, for one who lays something over it (bird-acts.js); `birdBearing` shows it as it is.
 * @param {object} a The figure: `bird` ({ frame, skeleton, size, state } of `createBirdFigure`), `seed` a number of its own, `pose` ('fly' on the wing, 'dead' still, anything else on the
 *   ground), and `group` whose place tells how fast it goes.
 * @param {{ talking?: boolean, bob: number }} bearing Whether it speaks; `bob` is given how far its body rises, metres.
 * @param {number} dt Seconds since the last frame.
 * @param {number} t Its clock, in seconds.
 * @returns {Float32Array} Its pose (`POSE`): the figure's own, which the next frame writes to again.
 */
export function bearBird(a, bearing, dt, t) {
  const { frame, size, state } = a.bird,
    { kind, stands } = frame,
    seed = a.seed ?? 0.5,
    fly = a.pose === 'fly',
    out = state.pose,
    slow = Math.sqrt(size), // a larger bird of one shape moves as much slower
    { x, z } = a.group.position;
  const gone = Math.hypot(x - state.x, z - state.z);
  if (dt > 0) state.going += ((gone < JUMP ? gone / dt / size : 0) - state.going) * Math.min(1, dt * 9);
  if (!(state.going < 60)) state.going = 0;
  state.x = x;
  state.z = z;
  if (state.aloft !== fly) {
    state.turned = state.aloft === null ? -9 : t;
    state.aloft = fly;
  }
  if (state.turned > t) state.turned = -9; // the clock was set back
  bearing.bob = 0;
  const since = t - state.turned;
  if (fly) {
    const seconds = riseSeconds(kind) * slow;
    if (since < seconds) risePose(frame, out, since / seconds);
    else {
      const n = Math.sin(t * 0.7 + seed * 40) * 0.6 + Math.sin(t * 0.31 + seed * 90) * 0.6,
        glides = kind.habit === 'soar' ? 1 - sstep(0.55, 0.95, n) : sstep(0.35, 0.75, n);
      flapPose(frame, _a, ((t - state.turned - seconds) * (wingbeat(kind) / slow)) % 1);
      glidePose(frame, _b, kind.habit === 'soar' ? 1 : 0.5);
      mixPoses(_a, _b, glides * sstep(seconds, seconds + 1.5, since), out);
    }
    shift(frame, out, stands.y);
    return out;
  }
  if (since < landSeconds(kind) * slow) {
    landPose(frame, out, since / (landSeconds(kind) * slow));
    shift(frame, out, stands.y);
    return out;
  }
  if (a.pose !== 'dead' && (t >= state.next || state.next > t + 12)) choose(state, seed, t, state.going > WALKS);
  const k = Math.min(1, dt * LOOK.snap);
  for (let i = 0; i < 3; i++) state.look[i] += (state.to[i] - state.look[i]) * k;
  state.low += (state.toLow - state.low) * Math.min(1, dt * 2);
  const nod = bearing.talking ? Math.max(0, Math.sin(t * CROAK.rate)) : 0;
  if (state.going > (kind.gait === 'hop' ? WALKS : BOUNDS)) {
    // both feet together, a leap at a time
    state.phase += dt / (BOUND.time * slow);
    const u = state.phase % 1,
      up = Math.sin(u * Math.PI);
    lookPose(frame, out, 0, 0.05, 0);
    out[POSE.lean] -= 0.18 * up;
    out[POSE.y] -= stands.y * 0.1 * (1 - up);
    out[POSE.leg + 2] += stands.y * 0.25 * (0.5 - u);
    out[POSE.leg + 8] += stands.y * 0.25 * (0.5 - u);
    bearing.bob = up * BOUND.rise * stands.height * size;
  } else if (state.going > WALKS) {
    state.phase += (dt * state.going) / strideOf(frame);
    walkPose(frame, _a, state.phase % 1);
    lookPose(frame, _b, 0, 0, 0);
    mixPoses(_b, _a, sstep(WALKS, WALKS * 3, state.going), out);
  } else {
    state.phase = 0;
    lookPose(frame, out, state.look[0], state.look[1], state.look[2], state.low);
    const u = (t - state.since) / state.takes;
    if (state.act && u >= 0 && u < 1 && !bearing.talking) {
      const into = sstep(0, 0.16, u) * (1 - sstep(0.86, 1, u));
      if (state.act === 'peck') peckPose(frame, _a, 0.5 - 0.5 * Math.cos(u * state.takes * 14));
      else preenPose(frame, _a, state.place, 0.5 - 0.5 * Math.cos(u * state.takes * 13));
      mixPoses(out, _a, into, _b);
      out.set(_b);
    } else state.act = null;
  }
  if (nod > 0) {
    out[POSE.headPitch] -= nod * CROAK.nod;
    out[POSE.headY] -= nod * frame.neck * 0.2;
    out[POSE.headZ] += nod * frame.neck * 0.2;
    out[POSE.jaw] = nod * CROAK.gape;
  }
  return out;
}

/**
 * Poses a bird for a frame.
 * @param {object} a As `bearBird` takes them, and all the others.
 * @param {{ talking?: boolean, bob: number }} bearing
 * @param {number} dt
 * @param {number} t
 */
export function birdBearing(a, bearing, dt, t) {
  const { frame, skeleton } = a.bird;
  poseBird(frame, bearBird(a, bearing, dt, t), skeleton.matrices);
  skeleton.sent();
}

// Where it looks next, and now and then something else to do.
function choose(state, seed, t, busy) {
  const n = ++state.n;
  state.to[0] = (roll(seed, n, 1) * 2 - 1) * LOOK.yaw;
  state.to[1] = lerp(LOOK.pitch[0], LOOK.pitch[1], roll(seed, n, 2));
  state.to[2] = roll(seed, n, 3) < 0.3 ? (roll(seed, n, 4) * 2 - 1) * LOOK.tilt : 0;
  state.next = t + lerp(LOOK.hold[0], LOOK.hold[1], roll(seed, n, 5));
  state.toLow = roll(seed, n, 7) < 0.3 ? 0.9 : state.toLow * (roll(seed, n, 8) < 0.5 ? 0 : 1);
  if (busy || state.act) return;
  const act = roll(seed, n, 6);
  if (act < 0.08) begin(state, 'peck', t, 1.6 + roll(seed, n, 9));
  else if (act < 0.2) {
    begin(state, 'preen', t, 2.4 + 3 * roll(seed, n, 9));
    state.place = Math.min(2, Math.floor(roll(seed, n, 10) * 3));
  }
}
function begin(state, act, t, takes) {
  state.act = act;
  state.since = t;
  state.takes = takes;
  state.next = Math.max(state.next, t + takes);
}
