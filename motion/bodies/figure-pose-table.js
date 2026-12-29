/**
 * The poses a person's figure takes (a scene names one: `actor.pose`), as rows of nine targets, and the spring that eases a
 * figure from one to the next (createFigurePose runs it each frame).
 *
 * A pose is nine targets, named by these places in its row: the upper arms forward (less is further forward and up), the arms
 * out from the sides, the trunk's lean forward, how far the body is down on the ground (0 standing, 1 lying), how far the
 * figure's origin is lowered (in figure units: a figure of full size stands 1.8 m), and the thighs forward. Angles are radians.
 *
 * ```js
 * const poses = Object.keys(FIGURE_POSES);
 * const rate = easeRateOf('idle', 'sit');
 * ```
 *
 * @level matter
 * @need to know which poses a person has, or how fast they go from one to another
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';
import { gatherSpeed } from './action-dynamics.js';
import { supportFor } from './figure-support.js';

/** Places in a pose's row: the left and right upper arm forward (less is further forward and up). */
const POSE_ARM_L = 0,
  POSE_ARM_R = 1,
  /** The left and right arm out from the side. */
  POSE_OUT_L = 2,
  POSE_OUT_R = 3,
  /** The trunk's lean forward. */
  POSE_TRUNK = 4,
  /** How far the body is down on the ground: 0 standing, 1 lying. */
  POSE_LIE = 5,
  /** How far the figure's origin is lowered, in figure units. */
  POSE_HIPS = 6,
  /** The left and right thigh forward. */
  POSE_THIGH_L = 7,
  POSE_THIGH_R = 8,
  /** How many targets a pose has. */
  POSE_PARTS = 9;
/**
 * The poses, by name: what the hands then do in each is added by the gestures (figure-gestures.js), and a seat's or a knee's
 * height by the seat (figure-seat.js).
 * @type {Object<string, number[]>}
 */
const FIGURE_POSES = {
  sittalk: [-0.3, -1.0, 0.1, -0.1, 0.06, 0, -0.5, -1.5, -1.5], // seated and speaking
  idle: [0, 0, 0.05, -0.05, 0, 0, 0, 0, 0],
  walk: [0, 0, 0.05, -0.05, 0.04, 0, 0, 0, 0],
  cast: [-0.62, -1.28, 0.16, -0.2, -0.02, 0, -0.03, 0.16, -0.14], // one hand thrust out before the breast, the other lower and nearer: not both flung over the head
  point: [0, -1.5, 0.05, -0.05, 0, 0, 0, 0, 0],
  guard: [0.06, -0.42, 0.08, -0.12, 0.04, 0, -0.03, 0.2, -0.18], // the sword hand before the belt, its elbow bent (figure-gestures.js); the free arm by the side
  strike: [0.06, -0.42, 0.08, -0.12, 0.06, 0, -0.03, 0.24, -0.2], // swinging freely from the guard and back (figure-pose.js), the elbow bent
  dead: [-0.22, -0.45, -0.58, 0.42, 0, 1, 0, -0.18, -0.42],
  kneel: [-0.62, -0.12, 0.06, -0.08, 0.2, 0, -0.42, -1.45, 0.35], // on the right knee: the left forearm lies on the raised thigh (figure-gestures.js)
  cower: [-1.55, -1.25, -0.18, 0.14, 0.56, 0, -0.3, -0.64, -0.26],
  talk: [0, 0, 0.05, -0.05, 0, 0, 0, 0, 0], // the hands' work is added by figure-gestures.js, as for reach, carry and point
  reach: [-0.2, -1.25, 0.08, -0.06, 0.07, 0, -0.02, 0.1, -0.08], // a hand put out to something a step away: a lean, not a lunge
  carry: [-1.08, -1.14, 0.08, -0.08, 0, 0, -0.012, 0.07, -0.06], // weighted load held close, the knees hardly bent for it: hips lower than this walk in a crouch; waist counterbalance in figure-gestures.js
  sit: [-0.3, -0.5, 0.1, -0.1, 0.06, 0, -0.5, -1.5, -1.5],
  perch: [0, 0, 0.1, -0.1, 0, 0, 0, 0, 0],
  fly: [0, 0, 0, 0, 0, 0, 0, 0, 0],
  prowl: [0, 0, 0, 0, 0, 0, 0, 0, 0],
  // the stances of what the hands then do (figure-gestures.js): a crossbow levelled, a bow drawn, a page read or written on, hands to a fire, an embrace
  aim: [0, 0, 0.05, -0.05, 0.04, 0, 0, 0.22, -0.2],
  shoot: [0, 0, 0.05, -0.05, 0, 0, 0, 0.25, -0.25],
  read: [0, 0, 0.05, -0.05, 0.02, 0, 0, 0, 0],
  write: [0, 0, 0.05, -0.05, 0.04, 0, 0, 0, 0],
  warm: [0, 0, 0.05, -0.05, 0.04, 0, 0, 0.1, -0.1],
  fold: [0, 0, 0.05, -0.05, 0, 0, 0, 0, 0], // standing with the arms folded across the chest (figure-gestures.js)
  embrace: [0, 0, 0.05, -0.05, 0.02, 0, 0, 0.08, -0.08],
  rest: [0, 0, 0.05, -0.05, -0.18, 0, -0.8, -0.62, -0.62], // sitting on the ground, knees up
  crouch: [0, 0, 0.05, -0.05, 0.42, 0, -0.42, -0.5, -0.1], // down on the haunches
  crawl: [-1.3, -1.3, 0.05, -0.05, 1.25, 0, 0.17, -1.25, -1.25], // on hands and knees
  // swimming: the body slanted low in the water, the arms reaching ahead, the legs trailing in line and kicking (figure-gestures.js);
  // the origin is the water's face, so the shoulders and the top of the chest ride just above it
  swim: [-2.15, -2.15, 0.22, -0.22, 0.85, 0, -0.8, 0.22, 0.22],
  // walking or standing bent under a low ceiling: the trunk bent at the waist, the knees bent (figure-gestures.js)
  stoop: [0, 0, 0.05, -0.05, 0.04, 0, 0, 0, 0],
  climb: [-2.5, -2.5, 0.08, -0.08, 0.05, 0, 0, 0, 0], // hands above the head on a wall, a ladder or a rope
  lie: [-0.32, -0.36, -0.16, 0.16, 0, 1, 0, -0.06, -0.14], // lying on the back, alive or laid out on a bier
  prone: [-2.1, -2.45, -0.45, 0.35, 0, 1, 0, 0.05, 0.18], // face down, the arms flung out ahead
  slump: [-0.42, -0.22, -0.08, 0.12, 0.36, 0, -0.16, -0.36, -0.14], // wounded or spent on one's feet, a hand to the ribs
  wounded: [-0.42, -0.22, -0.08, 0.12, 0.36, 0, -0.16, -0.36, -0.14],
  suspended: [-1.36, -1.52, -0.42, 0.46, -0.24, 0, 0, -0.26, -0.08], // held off the ground by sorcery, back arched and legs hanging
  bound: [0, 0, -1.68, 1.68, 0.06, 0, 0, -0.16, -0.08], // nailed or lashed to a crossbeam or frame, wrists spread wide
  crucified: [0, 0, -1.68, 1.68, 0.06, 0, 0, -0.16, -0.08],
  search: [-0.55, -0.95, -0.06, 0.06, 0.24, 0, -0.08, -0.22, 0.14], // leaning in to rummage through shelves, packs, or ground
  restrain: [-1.18, -1.04, -0.14, 0.14, 0.18, 0, -0.09, -0.34, 0.28], // braced lunge holding another person back
  lean: [-0.76, -0.72, -0.12, 0.12, 0.24, 0, -0.06, 0.12, -0.08], // forearms resting on a ship's rail, parapet, or table
};
/**
 * Poses whose legs do not stand (a climber's, a crawler's, one held or bound off the ground): the gesture moves them.
 * @type {Object<string, boolean>}
 */
const LEGS_FREE = { crawl: true, climb: true, swim: true, suspended: true, bound: true, crucified: true };
// Precompose only compatible pairs. Frame code edits a separate copy when fitting a seat or slope.
const supported = Object.create(null);
for (const base of ['kneel', 'crouch', 'sit', 'lie', 'prone']) {
  const rows = (supported[base] = Object.create(null));
  for (const task of Object.keys(FIGURE_POSES)) {
    if (supportFor(base, task)) rows[task] = FIGURE_POSES[task].slice(0, POSE_TRUNK).concat(FIGURE_POSES[base].slice(POSE_TRUNK));
  }
}

/**
 * The targets of an actor's pose, as the table has them (`idle`'s for a pose it does not name).
 * @param {{pose: string, support?: string|null}} a - The actor.
 * @returns {number[]} The pose's row.
 */
const stanceOf = a => (a.support && supported[a.support]?.[a.pose]) || FIGURE_POSES[a.pose] || FIGURE_POSES.idle;
// A copy of a pose's targets that this frame may change (a seat's height, an arm that carries something). One copy serves every actor in turn.
const edited = [0, 0, 0, 0, 0, 0, 0, 0, 0];
/**
 * A copy of a pose's targets that this frame may change (a seat's height, an arm that carries something). One copy serves
 * every actor in turn: it is overwritten by the next call.
 * @param {number[]} stance - A pose's row.
 * @returns {number[]} The shared copy.
 */
function editable(stance) {
  for (let j = 0; j < POSE_PARTS; j++) edited[j] = stance[j];
  return edited;
}
// Eases a pose's parts towards their targets as a damped spring does: gathering, then settling, never jumping. A change of
// posture (down to a seat, to the knees, to the ground) takes longer than a change of the arms; a falling body is not slowed
// before it lands, and what little it bounces is spent at once.
const QUICK = 11, // the spring's rate for the arms and trunk, and for a change of posture
  SLOW = 4.6, // going down on a knee, or into a seat, takes a person the better part of a second
  POSTURE_CHANGE = 0.05, // how far the hips or the lie must still go for the change to count as one of posture
  FALL_DAMPING = 0.45, // the share of the usual damping a falling body gets; one that gets up has to lift itself
  LANDING_BOUNCE = -0.2, // what is left of a body's speed when it reaches the ground, turned back
  ARMS_WAIT = 4, // times POSTURE_CHANGE the body is off its place when the arms begin to go at their own pace again
  LONGEST_STEP = 0.05; // seconds: a longer frame is eased as this long, so the spring never overshoots
/**
 * Eases an actor's pose (`a.cur`, with its speeds in `a.poseSpeed`) toward targets as a damped spring does: gathering, then
 * settling, never jumping. A change of posture takes longer than a change of the arms; a falling body is not slowed before it
 * lands, and what little it bounces is spent at once.
 * @param {{cur: number[], poseSpeed: number[]}} a - The actor.
 * @param {number[]} to - The targets (a pose's row, or an edited copy).
 * @param {number} dt - Seconds since the last frame.
 * @param {number} [slow] - The spring's rate for a change of posture (posture-change.js has its own).
 */
function easePose(a, to, dt, slow = SLOW) {
  const now = a.cur,
    speed = a.poseSpeed,
    step = Math.min(dt, LONGEST_STEP),
    off = Math.max(Math.abs(to[POSE_HIPS] - now[POSE_HIPS]), Math.abs(to[POSE_LIE] - now[POSE_LIE])) / POSTURE_CHANGE,
    body = off > 1 ? slow : QUICK,
    arms = lerp(QUICK, slow, sstep(1, ARMS_WAIT, off)); // they do not quicken all at once as the body arrives
  if (step <= 0) return;
  for (let j = 0; j < POSE_PARTS; j++) {
    const w = j === POSE_ARM_L || j === POSE_ARM_R || j === POSE_OUT_L || j === POSE_OUT_R ? arms : body,
      pull = w * w * (to[j] - now[j]) - 2 * w * (j === POSE_LIE && to[POSE_LIE] > now[POSE_LIE] ? FALL_DAMPING : 1) * speed[j];
    speed[j] += (j === POSE_LIE || j === POSE_HIPS ? pull : gatherSpeed(pull, speed[j], step)) * step; // a body that goes down has its weight
    now[j] += speed[j] * step;
  }
  if (now[POSE_LIE] > 1) {
    now[POSE_LIE] = 1;
    speed[POSE_LIE] *= LANDING_BOUNCE;
  }
}
/**
 * How fast that spring goes from one pose to another, for what has to know a body without posing it.
 * @param {string} from - A pose's name.
 * @param {string} to
 * @returns {number} Its rate, a second.
 */
const easeRateOf = (from, to) => {
  const [was, will] = [from, to].map(pose => FIGURE_POSES[pose] ?? FIGURE_POSES.idle);
  return Math.abs(will[POSE_HIPS] - was[POSE_HIPS]) > POSTURE_CHANGE || Math.abs(will[POSE_LIE] - was[POSE_LIE]) > POSTURE_CHANGE
    ? SLOW
    : QUICK;
};
/**
 * An actor takes its pose at once, with no easing from the one before (a scene opens on it).
 * @param {{pose: string, cur: number[], poseSpeed: number[]}} a - The actor.
 */
function takePose(a) {
  const to = stanceOf(a);
  for (let j = 0; j < POSE_PARTS; j++) {
    a.cur[j] = to[j];
    a.poseSpeed[j] = 0;
  }
  a.atRest = NaN;
  a.curl = NaN;
  a.onHands = NaN;
  a.brace?.fill(0);
  a.low = null; // whatever change of posture was under way (posture-change.js) is over
}

export {
  POSE_ARM_L,
  POSE_ARM_R,
  FIGURE_POSES,
  POSE_HIPS,
  LEGS_FREE,
  POSE_LIE,
  POSE_OUT_L,
  POSE_OUT_R,
  POSE_PARTS,
  POSE_THIGH_L,
  POSE_THIGH_R,
  POSE_TRUNK,
  easePose,
  easeRateOf,
  editable,
  stanceOf,
  takePose,
};
