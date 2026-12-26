/**
 * Getting up from a seat, from a knee and from the ground, and going down to a seat and a knee: which part of the body moves
 * when. Nobody rises straight up. The feet are drawn in under the knees and the trunk goes forward while the seat still has the
 * weight; the hips leave it only when the body is over the feet, and the trunk straightens as they rise. Sitting down is that
 * the other way round. So whoever has risen stands where their feet are, a step before the seat, and not inside it.
 *
 * Rising takes 1.21 s (0.17) and the hips leave the seat at 43 % of it; sitting down takes 1.43 s (0.23) (Krafft and others
 * 2022, Frontiers in Bioengineering and Biotechnology 10, 806614). The trunk leans to some 40 degrees from upright (Sibella
 * and others 2003, Clinical Biomechanics 18, 745).
 *
 * Everything is a time from the change on, kept on the actor: `low` (the posture its legs are held in, 'up' on its feet, 'down'
 * lying, crawling or hanging, null for one just set down), `changeT` (seconds since that changed, NaN when it is over), `wasLow`, `ahead` (how far before its own
 * place its hips are, figure units) and `footing` (where its feet stand).
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { HIPS as HIP } from '../../geometry/bodies/figure-bones.js';
import { newFeet } from '../walking/biped-foot-path.js';
import { FIGURE_POSES, POSE_HIPS, LEGS_FREE, POSE_LIE, easeRateOf } from '../bodies/figure-pose-table.js';

const LOW = { sit: 'sit', sittalk: 'sit', kneel: 'kneel', rest: 'rest' };
// Times in seconds from the change, each [from, to]; lengths in figure units; angles in radians. `holds`: how long the old
// posture is kept while the trunk goes forward. The times of single parts are estimates within the measured whole.
const UP = {
  sit: { holds: 0.5, lean: 0.6, leans: [0, 0.56], straightens: [0.6, 1.65], hips: [0.28, 1.35], left: [0.02, 0.3], right: [0.14, 0.44], ahead: 0.32 }, // prettier-ignore
  kneel: { holds: 0.45, lean: 0.4, leans: [0, 0.5], straightens: [0.5, 1.45], hips: [0.28, 1.25], left: [0.02, 0.32], right: [0.45, 0.85], ahead: 0.32 }, // prettier-ignore
  rest: { holds: 0.5, lean: 0.75, leans: [0, 0.6], straightens: [0.7, 1.8], hips: [0.25, 1.5], left: [0, 0.3], right: [0.2, 0.52], ahead: 0.32 }, // prettier-ignore
};
const DOWN = {
  sit: { lean: 0.52, leans: [0, 0.62], straightens: [0.62, 1.4], hips: [0, 0.85], left: [0.04, 0.38], right: [0.34, 0.7] },
  kneel: { lean: 0.16, leans: [0, 0.45], straightens: [0.5, 1.2], hips: [0, 0.6], left: [0.02, 0.4], right: [0.36, 0.8] },
};
const STANDS = -0.3; // figure units under its height on its feet: lower, on the haunches, nobody has risen
const OVER = { up: 1.85, down: 1.5 }, // seconds after which a change is over
  BEFORE_SEAT = 0.95, // from here on someone who already stood before the seat puts the feet out, seated
  AT_TABLE = 0.16, // how far before the seat someone stands who has a table there
  RATES = [3, 6.6, 4.2, 0.6], // a second, how quickly the hips are let go at first, later as they rise and as they sink, and the seconds between
  LANDED = [0.95, 1.35],
  STEPS_UP = 0.05, // how high a foot is lifted on its way
  TAKES_HOLD = 0.22, // seconds in which the feet of someone rising come to be held to their places,
  ON_THE_LEGS = 0.35, // from when the seat is left until the legs have the body,
  LETS_GO = 0.25, // and once they are in them are left to the legs that stand on them
  BACK_HOME = 1.1, // a second, how quickly someone who has risen, with no seat behind them, goes back to their own place
  SETTLES = 0.58, // the share of the way before their place at which they come to stand
  WALKED_OFF = 4, // and walking
  APART = 0.03;
/** Seconds after which someone getting up may walk off. */
export const RISEN_AFTER = 1;
const eased = (span, t) => {
  const x = clamp((t - span[0]) / (span[1] - span[0]), 0, 1);
  return x * x * x * (10 + x * (6 * x - 15));
};

/**
 * What a change of posture asks of a frame (`change`): the trunk's lean about the hips, or its bend at the waist where a knee
 * holds the hips; how far the hips are carried forward (`hips`) and up (`lift`) from where a lean from the feet would have them;
 * how far each foot is held to its place (`keptL`, `keptR`, 0 to 1) and to the ground (`levelL`, `levelR`); the rate at
 * which its pose is eased to; and how far before its seat there is room to stand, figure units (`room`), which is told it.
 *
 * @returns {object} A new record, with no change on its way.
 */
export const postureWork = () => ({ on: false, up: false, lean: 0, bend: 0, hips: 0, lift: 0, keptL: 0, keptR: 0, levelL: 0, levelR: 0, rate: 0, room: Infinity }); // prettier-ignore

/**
 * Moves an actor's change of posture on by a frame. Call it before its pose is chosen.
 * @param {object} a - The actor.
 * @param {string} base - The posture its pose asks of its legs.
 * @param {number} dt - Seconds since the last frame.
 * @param {object|null} seat - The seat it has, if that is here.
 * @param {object} change - postureWork(), filled; its `room` is read.
 * @returns {string} The posture its legs have this frame: `base`, or the one it is still leaving.
 */
export function changePosture(a, base, dt, seat, change) {
  const stands = FIGURE_POSES[base] ?? FIGURE_POSES.idle,
    low = a.mount || a.mounting ? null : (LOW[base] ?? (stands[POSE_LIE] > 0 || LEGS_FREE[base] ? 'down' : 'up'));
  change.on = false;
  change.lean = change.bend = change.lift = change.keptL = change.keptR = change.levelL = change.levelR = 0;
  if (low !== a.low) {
    const from = a.low,
      rises = low === 'up' && !!UP[from] && stands[POSE_HIPS] > STANDS,
      sinks = from === 'up' && !!DOWN[low];
    a.low = low;
    a.wasLow = from;
    a.changeT = low && (rises || sinks) ? 0 : NaN;
    if (rises) findFeet(a, seat, change.room);
    else if (!sinks) a.ahead = a.footing = 0;
  }
  if (Number.isNaN(a.changeT)) {
    if (a.ahead || a.footing) goesHome(a, dt, seat);
    change.hips = a.ahead;
    return base;
  }
  const up = a.low === 'up',
    way = up ? UP[a.wasLow] : DOWN[a.low],
    was = a.changeT,
    t = (a.changeT += dt);
  change.on = true;
  change.up = up;
  const since = up ? t - way.holds : t;
  change.rate = lerp(RATES[0], RATES[up ? 1 : 2], sstep(0, RATES[3], since));
  const lean = way.lean * eased(way.leans, t) * (1 - eased(way.straightens, t));
  if ((up ? a.wasLow : a.low) === 'kneel') change.bend = lean;
  else {
    change.lean = lean;
    change.lift = HIP * (1 - Math.cos(lean));
  }
  // both the hips and the feet go the same share of what is left of their way, however the last change ended
  const on = (span, at, to) => {
    const before = eased(span, was),
      now = eased(span, t);
    return now > before ? at + ((to - at) * (now - before)) / (1 - before) : at;
  };
  a.ahead = on(way.hips, a.ahead, up ? a.footing : 0);
  change.hips = a.ahead - HIP * Math.sin(change.lean);
  if (up) {
    const feet = a.feet,
      stands = Math.max(way.right[1], way.holds + ON_THE_LEGS);
    for (let i = 0; i < 2; i++) {
      const span = i ? way.right : way.left;
      feet[i] = on(span, feet[i], a.footing + (i ? -APART : APART));
      if (was < span[1]) feet[4 + i] = STEPS_UP * Math.sin(Math.PI * eased(span, t));
    }
    change.keptL = change.keptR = change.levelL = change.levelR = sstep(0, TAKES_HOLD, t) * (1 - sstep(stands, stands + LETS_GO, t));
  } else {
    const late = a.footing > AT_TABLE / 2 ? BEFORE_SEAT : 0,
      left = a.feet ? eased(way.left, t - late) : 1,
      right = a.feet ? eased(way.right, t - late) : 1;
    change.keptL = 1 - left;
    change.keptR = 1 - right;
    const level = 1 - sstep(LANDED[0], LANDED[1], t - late); // the soles stay by the ground until the hips are down and the legs' own bend has them there
    change.levelL = a.feet ? Math.max(level, change.keptL) : 0;
    change.levelR = a.feet && a.low !== 'kneel' ? Math.max(level, change.keptR) : change.keptR; // a knee on the ground has its foot up on the toes
    if (a.feet) {
      a.feet[4] = STEPS_UP * Math.sin(Math.PI * left);
      a.feet[5] = STEPS_UP * Math.sin(Math.PI * right);
    }
  }
  if (t > (up ? OVER.up : OVER.down) + (a.footing && !up ? BEFORE_SEAT / 2 : 0)) {
    a.changeT = NaN;
    if (!up) a.ahead = a.footing = 0;
  }
  return up && t < way.holds ? a.wasLow : base;
}

/**
 * Which posture a pose holds the legs in.
 * @param {string} pose
 * @returns {'sit' | 'kneel' | 'rest' | 'down' | 'up'} 'down' for one lying, crawling or hanging, 'up' for one on their feet.
 */
export const postureOf = pose => LOW[pose] ?? ((FIGURE_POSES[pose]?.[POSE_LIE] ?? 0) > 0 || LEGS_FREE[pose] ? 'down' : 'up');

// How far the spring easePose has each part of a pose on has gone after some seconds.
const sprung = (rate, seconds) => 1 - (1 + rate * seconds) * Math.exp(-rate * seconds);

/**
 * How far somebody has got from one pose to another, for what has to know a body without posing it: a scene's forecast.
 * @param {string} from - The pose they leave.
 * @param {string} to - The one they go to.
 * @param {number} seconds - Since they began.
 * @param {boolean} [table=false] - Whether they rise from a seat at a table.
 * @returns {{ share: number, lean: number, ahead: number }} As `postureUnderWay` answers.
 */
export function poseUnderWay(from, to, seconds, table = false) {
  const left = postureOf(from),
    takes = postureOf(to),
    risen = takes === 'up' && (FIGURE_POSES[to] ?? FIGURE_POSES.idle)[POSE_HIPS] > STANDS;
  if (left !== takes && ((risen && UP[left]) || (left === 'up' && DOWN[takes]))) return postureUnderWay(left, takes, seconds, table);
  const squats = (FIGURE_POSES[from] ?? FIGURE_POSES.idle)[POSE_HIPS] < STANDS && left === 'up' && risen;
  return {
    share: sprung(easeRateOf(from, to), Math.max(0, seconds)),
    lean: squats ? SQUAT_LEANS.most * eased(SQUAT_LEANS.goes, seconds) * (1 - eased(SQUAT_LEANS.comes, seconds)) : 0,
    ahead: 0,
  };
}

// How whoever rises from their haunches leans forward as the hips go up first: radians, and seconds from and to (measured on the figure).
const SQUAT_LEANS = { most: 0.62, goes: [0, 0.45], comes: [0.4, 1.05] };

const CARRIED = -0.1; // how high its hips must be meant to come for a body's legs to have to lift it

/**
 * How long somebody who goes from one pose off the ground to another is on their way up, and cannot walk off yet (figure-pose-frame.js getsUp).
 * @param {string} from - The pose they leave.
 * @param {string} to - The one they go to.
 * @returns {number} Seconds; 0 for one who does not get up.
 */
export function risesFor(from, to) {
  const [was, will] = [from, to].map(pose => FIGURE_POSES[pose] ?? FIGURE_POSES.idle);
  if (postureOf(to) !== 'up') return 0;
  if (UP[postureOf(from)] && will[POSE_HIPS] > STANDS) return RISEN_AFTER;
  const share = was[POSE_HIPS] < STANDS && will[POSE_HIPS] > CARRIED ? (STANDS - was[POSE_HIPS]) / (will[POSE_HIPS] - was[POSE_HIPS]) : 0,
    rate = easeRateOf(from, to);
  let seconds = 0;
  while (sprung(rate, seconds) < share) seconds += 0.02;
  return seconds;
}

/**
 * How far somebody has got in getting up or going down, for what has to know a body without posing it: a scene's forecast.
 * @param {string} from - The posture they leave (`postureOf`).
 * @param {string} to - The one they go to.
 * @param {number} seconds - Since they began.
 * @param {boolean} [table=false] - Whether they rise from a seat at a table.
 * @returns {{ share: number, lean: number, ahead: number }} `share`: how much of the new shape the body has, 0 to 1; `lean`: how far
 *   the trunk is tipped forward about the hips, radians; `ahead`: how far before their own place the hips are, figure units.
 */
export function postureUnderWay(from, to, seconds, table = false) {
  const rises = to === 'up' && UP[from],
    way = rises || (from === 'up' && DOWN[to]) || null,
    rate = lerp(RATES[0], RATES[rises ? 1 : 2], 0.8),
    share = sprung(rate, Math.max(0, seconds - (rises ? rises.holds : 0)));
  if (!way) return { share, lean: 0, ahead: 0 };
  // without a seat behind them they shift back toward their place, as far as the feet they stand on let them
  const stays = lerp(SETTLES, 1, Math.exp(-BACK_HOME * 1.5 * Math.max(0, seconds - OVER.up - 0.3)));
  return {
    share,
    lean: way.lean * eased(way.leans, seconds) * (1 - eased(way.straightens, seconds)),
    ahead: rises ? (from === 'sit' ? (table ? AT_TABLE : rises.ahead) : rises.ahead * stays) * eased(way.hips, seconds) : 0,
  };
}

// Where the feet of someone about to rise are, from the body as it was last posed, and where they will stand.
function findFeet(a, seat, room) {
  a.footing = Math.min(room, a.wasLow === 'sit' && seat?.table ? AT_TABLE : UP[a.wasLow].ahead);
  const feet = (a.feet ??= newFeet(0, 0, 0)),
    size = a.group.scale.y;
  for (let i = 0; i < 2; i++) {
    const at = (i ? a.footR : a.footL).matrixWorld.elements,
      root = a.group.matrixWorld.elements,
      x = (at[12] - root[12]) / size,
      z = (at[14] - root[14]) / size;
    feet[i] = feet[2 + i] = x * Math.sin(a.yaw) + z * Math.cos(a.yaw);
    feet[4 + i] = feet[18 + i] = feet[20 + i] = feet[22 + i] = 0;
  }
  a.hip = NaN;
}

// Whoever has risen from a seat stays before it until they walk; from the ground, they step back to their own place.
function goesHome(a, dt, seat) {
  const walks = a.speed > 0.3;
  if (!walks && seat) return;
  const share = Math.exp(-dt * (walks ? WALKED_OFF : BACK_HOME));
  a.footing = a.footing * share < 0.002 ? 0 : a.footing * share;
  if (walks || !a.feet) a.ahead = Math.min(a.ahead, a.footing);
  else a.ahead += ((a.feet[0] + a.feet[1]) / 2 - a.ahead) * Math.min(1, dt * 5);
  if (a.footing === 0 && Math.abs(a.ahead) < 0.02) a.ahead = 0;
}
