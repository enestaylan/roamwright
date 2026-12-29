/**
 * A movement to be had alone, for any skeleton (geometry/bodies/skeleton.js): a walk, a run, a stand, a gesture, sitting, riding, a fall, a hand that
 * reaches. It is told the skeleton's names and lengths, and how fast, how large, how heavy and in what mood; a longer leg then steps longer and
 * slower by itself. The pose is worked out from the time alone, so it can be wound back, and nothing new is made in a frame.
 *
 * The crowd's people are posed by the very same functions (body-walk.js, body-poses.js), and a film's people do the same acts. A world adds a
 * movement of its own with `defineKind('movement', ...)`, and may then ask for it here, of a crowd (`focus`) or of a film's actor by its name.
 *
 * ```js
 * import * as THREE from 'three';
 * import { jointsOf, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
 * import { createMovement } from 'roamwright/motion/people/movement.js';
 *
 * const troll = skeletonOf({ high: 3, arm: 1.3 }),
 *   figure = new THREE.Group(),
 *   bones = {}; // your own bones or groups of three.js, by the skeleton's names
 * for (const { name, on, at } of jointsOf(troll)) {
 *   bones[name] = new THREE.Group();
 *   bones[name].position.set(...at);
 *   (on ? bones[on] : figure).add(bones[name]);
 * }
 * const walk = createMovement('walk', { skeleton: troll, bones, weight: 0.6, mood: 'glad' });
 * // each frame: walk.pose(seconds); figure.position.z = walk.travels * seconds;
 * ```
 *
 * @level part
 * @need to have my own skeleton walk, run, sit, fall, reach or make a gesture
 * @module
 */
import { bindBody } from '../../geometry/bodies/skeleton.js';
import { nearestWord } from '../../runtime/kinds/nearest-word.js';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { kindOf } from '../../runtime/kinds/kinds.js';
import { plantBothFeet } from './both-feet.js';
import { bucklePose, fallenPose, groundPose, hangPose, kneelPose, ridePose, sitPose, tipOver } from '../walking/body-poses.js';
import { gestureAt, gesturePose, gestureStride } from './body-gesture.js';
import { leanFor, reachTo, stoopFor } from '../walking/body-reach.js';
import { createBodyWalk, walkManner, walkNow } from '../walking/body-walk.js';
import { idleLife, idleSway } from './crowd-idle.js';
import { crowdStride } from '../walking/crowd-stride.js';
import { defineAct } from './define-act.js';
import { FIGURE_ACTS } from './figure-acts.js';
import { GRAVITY } from '../physics/free-fall.js';
import { GAIT_STYLES, createGait, ladenGait } from '../walking/gait-styles.js';

/**
 * How somebody feels, as it shows in how they move: shares of the plain walk in the words of a gait (gait-styles.js), with `pace`, how fast, and
 * `reach`, how large they make a movement. The amounts follow what people who walked in a mood were measured to do (Roether, Omlor, Christensen
 * and Giese 2009, Journal of Vision 9(6), 15): the sad and the fearful slow and small, the sad bent and the glad and the angry fast and large.
 * @type {Object<string, object>}
 */
export const MOODS = {
  calm: {},
  glad: { pace: 1.12, reach: 1.12, lift: 1.2, hips: 1.2, sway: 1.1, chin: -0.06 },
  sad: { pace: 0.74, reach: 0.72, lift: 0.7, sway: 1.2, elbow: 0.7, chin: 0.16, stoop: 0.14 },
  proud: { pace: 0.94, reach: 1.04, sway: 0.7, narrow: 0.7, elbow: 0.7, lean: -0.03, chin: -0.08 },
  afraid: { pace: 0.86, reach: 0.68, lift: 0.8, narrow: 0.6, elbow: 2.4, lean: 0.05, chin: 0.05, stoop: 0.1 },
  angry: { pace: 1.18, reach: 1.15, hips: 0.8, elbow: 1.6, lean: 0.06, chin: 0.05 },
};

const WALKS = 1.3, // metres a second a person's own legs walk at, and run at; other legs by the square root of their length
  RUNS = 3.4,
  HEAVY = { pace: 0.3, slower: 0.5 }, // how much of its pace the heaviest walk loses, and how much longer a heavy body takes over an act
  REACHES = 0.85, // seconds an arm of a person's size takes to a thing
  UNSTEADY = 0.06, // radians one who falls is off the upright as the fall begins, and
  DOWN = Math.PI / 2,
  TALL = 1.98, // how tall a body is, a share of its hips' height
  LYING = 1.15, // how much longer than the way down it is until they lie loose
  ROCKS = TAU * 1.6; // how often a mount's walk rocks its rider, radians a second

// A mood by its name, a walk's style by its name, or a row of the same shares.
function moodOf(mood) {
  if (typeof mood === 'object') return mood;
  const known = MOODS[mood] ?? GAIT_STYLES[mood];
  if (!known) throw new Error(`There is no mood "${mood}". Did you mean "${nearestWord(mood, [...Object.keys(MOODS), ...Object.keys(GAIT_STYLES)])}"?`); // prettier-ignore
  return known;
}

/**
 * What a movement is told in a frame. The body stands at ease when it is posed, and the movement turns what it will. Somebody of a crowd whose
 * `focus` is a world's own movement is posed with the same; what is marked so is there only for a movement had alone.
 * @typedef {object} MovementNow
 * @property {number} t Seconds since it began, or the crowd's clock.
 * @property {number} own The figure's own draw, 0 to 1, so that no two do it together.
 * @property {number} rest The breath's slow sway, -1 to 1.
 * @property {number} shift Where they look, -1 to 1, slower.
 * @property {number} pace How fast, a share.
 * @property {number} reach How large, a share.
 * @property {number} weight How heavy they are or what they bear, 0 to 1.
 * @property {number} [seconds] (Alone) How long it takes.
 * @property {number[] | number} [to] (Alone) What it is done to.
 * @property {import('../../geometry/bodies/skeleton.js').BodyArm} [arm] (Alone) The arm that reaches.
 * @property {object} [feet] (Alone) How one who stands plants their feet, if they do (both-feet.js).
 * @property {number} [rests] (Alone) How far over onto one leg one who stands rests their weight, a share.
 * @property {{ ph: number, vary: number, fall: number }} [person] (Alone) The same draws as a member of a crowd has them.
 */

/**
 * The engine's movements by name, and what a row of the family `movement` may hold: `speed`, what it goes at, metres a second for a person;
 * `seconds`, how long one takes that is done once, or how to work that out; `begins(go, now, body)`, which sets how the legs go (`walkNow`); and
 * `pose(body, now)`, which turns the bones over that. Or `act` alone: the arguments of `defineAct` (define-act.js), a table of moments.
 * @type {Object<string, { title: string, speed?: number, seconds?: number | Function, begins?: Function, pose?: Function }>}
 */
export const MOVEMENTS = {
  walk: { title: 'Walk', speed: WALKS },
  run: { title: 'Run', speed: RUNS },
  stand: {
    title: 'Stand at ease, the weight going from leg to leg',
    begins: (go, now) => void (go.sway = idleSway(now.t, now.person.ph, now.rests)),
    pose(body, now) {
      _ease.t = now.t;
      _ease.look = now.look;
      _ease.rests = now.rests;
      idleLife(body, now.person, _ease);
      if (now.feet) plantBothFeet(body, now.feet);
    },
  },
  sit: { title: 'Sit on a seat', pose: (body, { rest, shift }) => sitPose(body, rest, shift) },
  ground: { title: 'Sit on the ground, the knees drawn up', pose: (body, { rest, shift }) => groundPose(body, rest, shift) },
  kneel: { title: 'Kneel', pose: (body, { rest, shift }) => kneelPose(body, rest, shift) },
  ride: {
    title: 'Ride: the root is the ground under a saddle as high as a seat',
    pose: (body, { t, rest, shift, reach, pace }) => ridePose(body, rest, shift, 0.05 * reach * Math.sin(ROCKS * pace * t)),
  },
  hang: { title: 'Hang by the wrists', pose: body => hangPose(body) },
  fall: {
    title: 'Fall down dead, on the back or (`to: -1`) on the face, and lie',
    seconds: (body, now) => LYING * fallsIn(body, now),
    pose(body, now) {
      // a body tips like a pole from the feet: the slower the taller, and faster and faster
      const rate = Math.acosh(DOWN / UNSTEADY) / fallsIn(body, now),
        over = clamp((UNSTEADY * (Math.cosh(rate * now.t) - 1)) / (DOWN - UNSTEADY), 0, 1);
      bucklePose(body, over);
      fallenPose(body, now.person, over);
      tipOver(body, over * now.person.fall);
    },
  },
  reach: {
    title: 'Bring a hand to a place (`to`) and keep it there',
    seconds: ({ size }, { pace }) => (REACHES * Math.sqrt(size)) / pace,
    begins: (go, now, body) => void (go.crouch = stoopFor(body, now.to) * comeTo(now)),
    pose(body, now) {
      const share = comeTo(now);
      body.chest.rotation.x += leanFor(body, now.arm, now.to) * share;
      reachTo(body, now.arm, now.to, share);
    },
  },
};
// The acts as rows, and the movements over them.
const BUILT_IN = { ...Object.fromEntries(Object.entries(FIGURE_ACTS).map(([name, act]) => [name, { act }])), ...MOVEMENTS };

const _ease = { t: 0, idle: 1, rests: 1, talking: false, handsFree: true };
const fallsIn = ({ rig }, { pace }) => Math.acosh(DOWN / UNSTEADY) / Math.sqrt((1.5 * GRAVITY) / (TALL * rig.hipHeight)) / pace;
// How far one who reaches has come, from rest to rest the least jerky way (Flash and Hogan 1985).
function comeTo({ t, seconds }) {
  const x = clamp(t / seconds, 0, 1);
  return x * x * x * (10 + x * (6 * x - 15));
}

/**
 * Makes a movement of a skeleton.
 *
 * @param {string} name One of {@link MOVEMENTS}, an act of `FIGURE_ACTS` (figure-acts.js) such as `'bow'`, or a world's own.
 * @param {object} [options]
 * @param {import('../../geometry/bodies/skeleton.js').Skeleton} [options.skeleton] Its names and lengths; a grown person's left out.
 * @param {Record<string, object> | ((name: string) => object | undefined)} [options.bones] Its bones by those names; left out, plain records that are
 *   read back (`movement.body`).
 * @param {number} [options.pace=1] How fast: a share of the pace its own legs choose.
 * @param {number} [options.reach=1] How large: a share of the step, the swing of the arms, the size of a gesture.
 * @param {number} [options.weight=0] How heavy it is or what it bears, 0 to 1 for as much again as itself: slower, lower and wider.
 * @param {string | object} [options.mood='calm'] One of {@link MOODS} or `GAIT_STYLES`, or a row of the same words.
 * @param {number} [options.seed=0] Its own draw, 0 to 1: where in the step it begins, which way it looks and how it falls.
 * @param {number[] | number} [options.to] What it is done to: for `reach` the place, [x, y, z] metres from where the figure stands and as it
 *   faces; for `fall` 1 on the back or -1 on the face.
 * @param {'left' | 'right'} [options.hand] The hand that reaches; left out, the one nearer.
 * @param {number} [options.arms=0] Which pair of arms it reaches with, the first or a further one.
 * @param {Array<Array<number[] | null>>} [options.habits] For `stand`: what this one does with their hands, by turns, instead of what anybody does; rows like those of
 *   `HABITS` (crowd-idle.js), the left arm's and the right one's.
 * @param {{ ahead?: number, apart?: number, over?: number, out?: number }} [options.feet] For `stand`: both feet kept flat on their places, for one who is seen from near by (both-feet.js, `plantBothFeet`);
 *   without it the free leg is eased as a crowd's are.
 * @param {number} [options.rests=1] For `stand`: how far over onto the one leg they rest their weight, times what people do on the whole.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.list] The world's own list of kinds, where a page has more than one world.
 * @returns {{ pose: (seconds: number) => void, body: import('../../geometry/bodies/skeleton.js').Body, travels: number, seconds: number }} `pose` turns the
 *   bones to a moment; `travels` is how fast it goes, metres a second, for whoever moves the figure along; `seconds` how long it takes, or Infinity.
 */
export function createMovement(name, options = {}) {
  const { skeleton, bones, weight = 0, seed = 0, to, hand, arms = 0, habits, feet, rests = 1, list } = options,
    row = kindOf('movement', name, { builtIn: BUILT_IN, list }),
    act = Array.isArray(row.act) ? defineAct(...row.act) : row.act,
    mood = moodOf(options.mood ?? 'calm'),
    pace = (options.pace ?? 1) * (mood.pace ?? 1),
    reach = (options.reach ?? 1) * (mood.reach ?? 1),
    body = bindBody(skeleton, bones),
    { size } = body,
    walk = createBodyWalk(body.rig),
    go = walkNow(),
    manner = mannerOf(mood, reach, weight),
    length = Math.sqrt(size),
    speed = (row.speed ?? 0) * length * pace * (1 - HEAVY.pace * weight),
    stride = size * crowdStride(speed / length) * manner.stride,
    quick = pace / (1 + HEAVY.slower * weight), // how fast an act goes by
    person = { ph: seed * TAU, vary: (seed * 7.13) % 1, fall: typeof to === 'number' ? to : 1 },
    now = {
      t: 0,
      own: seed,
      rest: 0,
      shift: 0,
      pace,
      reach,
      weight,
      seconds: Infinity,
      to,
      arm: armFor(body, to, hand, arms),
      person,
      look: habits && { habits },
      feet,
      rests,
    };
  if (name === 'reach' && !Array.isArray(to)) throw new Error('A hand that reaches is told where: { to: [x, y, z] }');
  if (act) now.seconds = act.seconds / quick;
  else if (row.seconds) now.seconds = typeof row.seconds === 'number' ? row.seconds / quick : row.seconds(body, now);
  go.speed = speed;
  go.stride = stride;

  function pose(seconds) {
    const t = Math.max(0, seconds),
      parts = act ? gestureAt(act, t * quick) : null;
    now.t = t;
    now.rest = go.rest = speed ? 0 : Math.sin(0.87 * t + person.ph);
    now.shift = Math.sin(0.42 * t + person.ph);
    go.phase = ((speed * t) / stride + seed) % 1;
    go.look = 0.21 * now.shift;
    row.begins?.(go, now, body);
    walk.begin(go, manner, body);
    if (parts) gestureStride(walk.stride, parts, size, reach);
    walk.go(body, go, manner);
    if (parts) gesturePose(body, act, t * quick, parts, reach);
    row.pose?.(body, now);
  }
  return { pose, body, travels: speed, seconds: now.seconds };
}

// How it walks: the mood's shares, as a load has them, and as large as it is made.
function mannerOf(mood, reach, weight) {
  const gait = ladenGait(createGait(), Object.assign(createGait(), mood), weight),
    manner = walkManner();
  for (const trait in manner) manner[trait] = gait[trait];
  manner.stride = gait.stride * clamp(reach, 0.4, 1.3);
  manner.arms *= reach;
  manner.lift *= lerp(1, reach, 0.6);
  return manner;
}

function armFor({ left, right, arms, hand: way }, to, hand, pair) {
  if (!Array.isArray(to)) return right;
  const side = hand ? (hand === 'right' ? way : -way) : to[0] < 0 ? -1 : 1;
  return arms.filter(arm => arm.side === side)[pair] ?? (side === way ? right : left);
}
