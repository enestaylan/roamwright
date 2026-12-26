/**
 * How a heavy animal on two legs stands when it stands still (saurian-pose.js): never square on both feet. It settles as it stops, one foot after the other,
 * into a stance with one ahead; its hips ride over the leg that bears it, and now and then it gives its weight to the other. Its feet stay where they are.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';

const SETTLE = 1.1, // seconds from the last stride to its stance
  LEAVE = 0.28, // and to be out of it as it goes on
  AHEAD = 0.12, // how far the one foot stands ahead of the middle and the other behind it, in hip heights
  OVER = 0.05, // how far its hips go over to the leg that bears it
  SINK = 0.012,
  LIFT = 0.05;

// How each one holds itself at rest, every figure drawn from its own seed between two, in radians: its head to a side and up or down, its trunk stooped, and
// for each arm how far it hangs ahead, how far it is bent, how far it stands off the body and how far its fingers are curled.
const OWN = {
  turn: [-0.42, 0.42],
  nod: [-0.16, 0.2],
  stoop: [-0.05, 0.13],
  ahead: [-0.3, 0.34],
  bend: [0.08, 0.85],
  off: [0, 0.2],
  curl: [-0.15, 0.4],
};
/**
 * @param {number} seed 0 to 1, an animal's own.
 * @returns {{ turn: number, nod: number, stoop: number, arms: { ahead: number, bend: number, off: number, curl: number }[] }} Its carriage; `arms` left, right.
 */
function carriageOf(seed) {
  let n = 0;
  const draw = ([from, to]) => {
      const drawn = Math.sin(seed * 127.1 + ++n * 311.7) * 43758.5453;
      return lerp(from, to, drawn - Math.floor(drawn));
    },
    arm = () => ({ ahead: draw(OWN.ahead), bend: draw(OWN.bend), off: draw(OWN.off), curl: draw(OWN.curl) });
  return { turn: draw(OWN.turn), nod: draw(OWN.nod), stoop: draw(OWN.stoop), arms: [arm(), arm()] };
}

/**
 * What a stance is kept in.
 * @returns {object} `settle`, 0 on the move to 1 settled; `over`, -1 its weight on the left leg to 1 on the right; `rest`, how still it is, 0 to 1; `own`,
 *   its carriage (`carriageOf`), and the `seed` that is of.
 */
const createStance = () => ({ settle: 0, over: 0, rest: 0, seed: 0.5, own: carriageOf(0.5) });

/**
 * Moves a stance on for a frame.
 *
 * @param {ReturnType<typeof createStance>} stance Changed in place.
 * @param {boolean} still Whether it stands on the ground and means to stay there.
 * @param {number} dt Seconds since the last frame.
 * @param {number} t Seconds on the world's clock.
 * @param {number} seed 0 to 1, its own: which foot it puts ahead, and when it shifts.
 */
function advanceStance(stance, still, dt, t, seed) {
  stance.settle = still ? Math.min(1, stance.settle + dt / SETTLE) : Math.max(0, stance.settle - dt / LEAVE);
  bear(stance, t, seed);
}
function bear(stance, t, seed) {
  if (stance.seed !== seed) {
    stance.seed = seed;
    stance.own = carriageOf(seed);
  }
  // it stays on a leg for some seconds and goes over to the other in two or three: so much weight is never thrown
  const wave = Math.sin(t * 0.31 + seed * 41) + 0.4 * Math.sin(t * 0.53 + seed * 17);
  stance.rest = sstep(0.6, 1, stance.settle);
  stance.over = stance.rest * lerp(-1, 1, sstep(-0.6, 0.6, wave));
}
/** A stance fully taken, for a body baked standing: `seed` is its own. Changes `stance`. */
function settleStance(stance, seed) {
  stance.settle = 1;
  bear(stance, 0, seed);
}

/**
 * Where a foot of the stance stands, over what its gait asks of it.
 *
 * @param {ReturnType<typeof createStance>} stance The stance.
 * @param {number} sign -1 the left foot, 1 the right.
 * @param {number} seed Its own, 0 to 1.
 * @param {number} hip Metres to its hip.
 * @returns {{ forward: number, lift: number, lateral: number }} In metres. `lateral` undoes what the hips go aside by.
 */
function stanceFoot(stance, sign, seed, hip) {
  const first = seed > 0.5 ? 1 : -1, // the foot it puts ahead, which it sets down first
    share = sign === first ? sstep(0, 0.5, stance.settle) : sstep(0.5, 1, stance.settle),
    far = AHEAD * (0.7 + 0.6 * ((seed * 7.3) % 1));
  foot.forward = sign * first * far * share * hip;
  foot.lift = LIFT * Math.sin(Math.PI * share) * hip;
  foot.lateral = -stanceHips(stance, hip).aside;
  return foot;
}
const foot = { forward: 0, lift: 0, lateral: 0 },
  hips = { aside: 0, down: 0 };
/** How far the hips are aside of the middle and sunk, in metres, in a stance of a beast `hip` metres high. Returns one object, used again. */
function stanceHips(stance, hip) {
  hips.aside = OVER * stance.over * hip;
  hips.down = SINK * stance.rest * (2 - Math.abs(stance.over)) * hip;
  return hips;
}

export { advanceStance, createStance, settleStance, stanceFoot, stanceHips };
