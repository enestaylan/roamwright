import { hashNumber } from '../math/random.js';
import { lerp } from '../math/scalar.js';

// ════════════════════════════════════════════════════════════════════════
//  How a large corvid holds itself (`createCorvidFigure`): on the ground its head goes to where it looks next in quick turns and
//  holds there, cocked now and then, and now and then it hops or shrugs its folded wings; in flight its wings beat. A bird that
//  speaks bobs its head with each croak.
// ════════════════════════════════════════════════════════════════════════
const BEATS = 7, // wing beats a second (radians) in flight, and how far each sweeps
  SWEEP = 0.7,
  HEAD_SNAP = 14, // how fast the head goes to where it looks next (a bird's head moves in quick turns, and holds)
  HEAD_YAW = 0.95, // radians: how far it looks either way, up and down, and how far it cocks its head
  HEAD_PITCH = [-0.32, 0.22],
  HEAD_COCK = 0.32,
  HOLD = [0.5, 2.6], // seconds a look is held
  HOP_TIME = 0.42, // seconds of a hop, and its height as a share of the bird's
  HOP_RISE = 0.09,
  SHRUG_TIME = 0.55, // seconds of a shrug of the folded wings, and how far it lifts them (radians)
  SHRUG_LIFT = 0.22,
  HOP_CHANCE = 0.1, // the chance with each new look of a hop, and of a shrug
  SHRUG_CHANCE = 0.14,
  CROAK = { rate: 6.5, nod: 0.14 }; // radians a second of a speaking bird's bob, and how far it nods (radians)
const roll = (a, n, k) => hashNumber(a.seed * 61.3 + n * 7.31 + k * 0.173);
const pulse = (t, from, span) => {
  const u = (t - from) / span;
  return u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0;
};

/**
 * Each frame: the wings folded or beating, the head's looks, now and then a hop or a shrug.
 *
 * @param {object} a The figure (`createCorvidFigure`'s, with `seed` a number of its own, and `pose`: 'fly' on the wing, 'dead'
 *   still, anything else on the ground). Its look's state is kept on it (`a.raven`).
 * @param {object} w What the pose writes for whoever places the figure: `outL`, `outR` (the wings' lift, radians) and `bob` (metres
 *   the body rises); it reads `talking`.
 * @param {number} dt Seconds since the last frame.
 * @param {number} t The figure's clock, in seconds.
 */
export function corvidPose(a, w, dt, t) {
  const R = (a.raven ||= { yaw: 0, pitch: 0, cock: 0, toYaw: 0, toPitch: 0, toCock: 0, next: 0, hop: -9, shrug: -9, n: 0 }),
    fly = a.pose === 'fly',
    [foldL, spreadL] = a.armL.children,
    [foldR, spreadR] = a.armR.children;
  if (foldL.visible === fly) {
    foldL.visible = foldR.visible = !fly;
    spreadL.visible = spreadR.visible = fly;
  }
  if (fly) {
    const beat = Math.sin(t * BEATS);
    w.outL = -beat * SWEEP;
    w.outR = beat * SWEEP;
    R.toYaw = R.toPitch = R.toCock = 0;
  } else if (a.pose !== 'dead' && t >= R.next) {
    const n = ++R.n;
    R.toYaw = (roll(a, n, 1) * 2 - 1) * HEAD_YAW;
    R.toPitch = lerp(HEAD_PITCH[0], HEAD_PITCH[1], roll(a, n, 2));
    R.toCock = roll(a, n, 3) < 0.3 ? (roll(a, n, 4) * 2 - 1) * HEAD_COCK : 0;
    R.next = t + lerp(HOLD[0], HOLD[1], roll(a, n, 5));
    const act = roll(a, n, 6);
    if (act < HOP_CHANCE) R.hop = t;
    else if (act < HOP_CHANCE + SHRUG_CHANCE) R.shrug = t;
  }
  const k = Math.min(1, dt * HEAD_SNAP);
  R.yaw += (R.toYaw - R.yaw) * k;
  R.pitch += (R.toPitch - R.pitch) * k;
  R.cock += (R.toCock - R.cock) * k;
  a.head.rotation.set(R.pitch + (w.talking ? Math.max(0, Math.sin(t * CROAK.rate)) * CROAK.nod : 0), R.yaw, R.cock);
  if (fly) return;
  const hop = pulse(t, R.hop, HOP_TIME),
    lift = Math.max(pulse(t, R.shrug, SHRUG_TIME), hop * 0.7);
  w.bob = hop * HOP_RISE * a.height;
  w.outL = -lift * SHRUG_LIFT;
  w.outR = lift * SHRUG_LIFT;
}
