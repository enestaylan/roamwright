/**
 * The walk and the run of any skeleton (geometry/bodies/skeleton.js), standing still between them: from how fast it goes and the share of the stride it is
 * in, the hips over the bearing foot, the measured legs (biped-cycle.js), the shoulders against the hips and every arm against its leg. It keeps
 * nothing between frames, so a scene can be wound back, and makes nothing new in one. The crowd's people walk by it (crowd-pose.js), and so does
 * a movement had alone (movement.js); a near figure's feet, which remember where they stand, are the stride of biped-stride.js on the same curves.
 *
 * ```js
 * import { bindBody, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
 * import { createBodyWalk, walkManner, walkNow } from 'roamwright/motion/walking/body-walk.js';
 *
 * const body = bindBody(skeletonOf({ high: 1 })), // a child
 *   walk = createBodyWalk(body.rig),
 *   manner = walkManner(),
 *   go = Object.assign(walkNow(), { speed: 0.9, stride: 1 });
 * go.phase = ((go.speed * seconds) / go.stride) % 1; // each frame
 * walk.begin(go, manner, body);
 * walk.go(body, go, manner);
 * ```
 *
 * @level part
 * @need to walk many figures of my own skeleton, told how fast each goes and where in its stride it is
 * @module
 */
import { lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { bipedCycleStride, createBipedCycle } from './biped-cycle.js';
import { CROWD_RUN } from './crowd-stride.js';
import { gaitSpeed } from './human-gait.js';

/** How far a common body's arms hang from its sides, radians. */
export const ARM_OUT = 0.18;

const MID_STANCE = 0.3,
  TOES_OUT = 0.12, // radians each foot points out (figure-legs.js)
  DROP_AT = 0.2, // the share of the stride at which the swinging leg's side hangs lowest
  ARM_LAG = 0.04,
  ELBOW_LAG = 0.1, // the forearm swings after the arm
  ARM_SWING = 0.262, // radians each way (figure-stride.js, armReach)
  ARM_BACK = 0.05, // and further behind the upright than before it
  ELBOW_FOLD = 0.28, // how much further the elbow is bent with the arm forward than with it back
  // The arm of a walker with a bag at that hip: how soon its swing back dies away, and how far it is held forward and bent, radians.
  BY_A_BAG = { stops: 20, before: 0.05, bent: 0.1 },
  SHOULDER_TURN = 0.075,
  HIP_TURN = 0.05,
  WALK_SWAY = 0.02, // how far the hips go over the bearing foot
  WALK_LIST = 0.04, // radians the hips drop on the side of the swinging leg; the shoulders and head stay all but level
  WALK_NARROW = 0.043, // metres each foot comes in under a walker, landing close to the line walked
  WALK_LOWER = 0.003, // metres a walker's hips are lower than a stander's
  STAND_APART = 0.024, // and one of a stander's feet is ahead of the middle, the other behind it
  REST_SWAY = 0.019, // how far a stander sways with the breath
  STOOPED_HEAD = 0.7; // the share of a bent back by which the head is raised to look ahead

/**
 * How one figure walks: shares of the plain walk in the words of a gait (gait-styles.js), and `chin`, `lean` and `stoop` in radians.
 * @typedef {{ arms: number, sway: number, hips: number, lift: number, narrow: number, elbow: number, lean: number, chin: number, stoop: number }} WalkManner
 */

/** The plain walk's manner, to be filled in. @returns {WalkManner} */
export const walkManner = () => ({ arms: 1, sway: 1, hips: 1, lift: 1, narrow: 1, elbow: 1, lean: 0, chin: 0, stoop: 0 });

/**
 * What a walk is told of one figure in one frame, to be filled in and passed on. Angles are radians, lengths those of the skeleton.
 * @returns {object} A new record, each of its fields as said beside it.
 */
export function walkNow() {
  return {
    phase: 0, // the share of the stride they are in: the left foot lands at 0
    speed: 0, // metres a second
    scale: 1, // how many times the size of its skeleton the figure is drawn
    stride: 1.4, // metres a whole stride covers
    step: 1, // the share of their stride each step covers, as they slow round a corner; below 0 they step back
    aside: 0, // and the share it goes to the side, as the skeleton has it
    stepping: 0, // how far they step on the spot, to turn, 0 to 1
    ground: 0, // how much the ground rises, a metre
    tread: null, // on uneven ground its height under each foot, as the legs' stride takes it (biped-cycle.js), in the lengths of the skeleton
    rest: 0, // a stander's slow sway, -1 to 1
    look: 0, // where the head is turned, radians, and how far it is bent down
    down: 0,
    crouch: 0, // how far the hips are down with the knees, but not in a run
    sway: 0, // how far a stander's hips are borne aside
    stance: 0, // and how far they are turned over the feet (motion/crowds/crowd-guard.js)
    runs: true, // whether they run when they are fast enough
    dances: 0,
    turns: 0, // the way a dancer goes round
    busy: 0, // how far the right hand is out at something before it
    clear: ARM_OUT, // how far the arms hang from the sides, for clothes that stand out
    beside: null, // for each arm how far out it hangs beside a bag there
  };
}

/**
 * What a walk makes of that, before a bone is turned: read by whoever lays something over it.
 * @typedef {{ walking: number, run: number, eased: number, over: number, arms: number, elbows: number, brisk: number, pacing: number }} WalkShares
 */

/**
 * The walk of one kind of legs.
 *
 * @param {object} rig The legs' lengths (`Body.rig`).
 * @returns {{ stride: object, shares: WalkShares, begin: (now: object, manner: WalkManner, body: object) => WalkShares, go: (body: object, now: object, manner: WalkManner) => void }}
 *   `begin` works out how the figure goes, and `go` turns its bones. Between the two, `stride` (bipedCycleStride) is what the feet will do, and may be
 *   changed: a fighter's stand is wider.
 */
export function createBodyWalk(rig) {
  const sample = createBipedCycle({ rig }),
    stride = bipedCycleStride(),
    shares = { walking: 0, run: 0, eased: 0, over: 0, arms: 0, elbows: 0, brisk: 0, pacing: 0 };

  function begin(now, manner, { size }) {
    const { phase, speed, scale, step } = now,
      walking = sstep(0.0, 0.55, speed);
    shares.walking = walking;
    shares.eased = Math.sin(phase * TAU) * walking;
    shares.over = Math.cos(TAU * (phase - MID_STANCE)) * walking;
    shares.arms = Math.cos(TAU * (phase - ARM_LAG)) * walking * manner.arms;
    shares.elbows = Math.cos(TAU * (phase - ELBOW_LAG)) * walking * manner.arms;
    const run = (shares.run = now.runs ? sstep(CROWD_RUN[0], CROWD_RUN[1], speed / (scale * Math.sqrt(size))) : 0),
      pacing = (shares.pacing = gaitSpeed(speed, scale * size)),
      sets = sstep(0, 0.12, speed);
    shares.brisk = sstep(0.2, 0.65, pacing);
    stride.stride = (now.stride / scale) * sets * step;
    stride.speed = pacing;
    stride.run = run;
    stride.going = Math.max(walking, now.stepping);
    stride.lift = manner.lift;
    stride.grade = now.ground;
    stride.tread = now.tread;
    stride.hipHeight = rig.hipHeight - walking * WALK_LOWER * size - now.crouch * (1 - run);
    stride.stagger = STAND_APART * size * (1 - stride.going);
    stride.aside = now.aside ? (now.stride / scale) * sets * now.aside : 0;
    stride.wide = stride.shift = stride.stance = 0;
    return shares;
  }

  // The arm that swings against the leg on its side, a further pair the later.
  function swing({ side, phase, upper, fore, hand }, now, manner, out) {
    const { walking, eased, pacing } = shares,
      { rest, busy, dances } = now,
      late = phase ? TAU * (now.phase - phase) : 0,
      arms = phase ? Math.cos(late - TAU * ARM_LAG) * walking * manner.arms : shares.arms,
      elbows = phase ? Math.cos(late - TAU * ELBOW_LAG) * walking * manner.arms : shares.elbows,
      trade = side > 0 && !phase ? busy * (1 + rest) : 0,
      beside = out > now.clear ? walking : 0; // it hangs beside a bag, and goes before it rather than back into it
    let to = ARM_BACK * walking - side * arms * ARM_SWING * sstep(-0.1, 0.42, pacing);
    if (beside && to > 0) to /= 1 + to * BY_A_BAG.stops;
    to -= beside * BY_A_BAG.before;
    upper.rotation.set(to - trade - dances * 0.22, -side * 0.065, side * (out + 0.015 * rest - dances * 0.32));
    fore.rotation.set(
      -0.12 -
        0.08 * manner.elbow * walking -
        BY_A_BAG.bent * beside -
        0.5 * ELBOW_FOLD * manner.elbow * (walking + side * elbows) -
        trade -
        dances * (0.45 + side * 0.24 * eased),
      0,
      0,
    );
    hand.rotation.set(0.04, 0, 0.025 * rest);
  }

  function go(body, now, manner) {
    const { root, chest, head, arms, legs, size } = body,
      { phase, rest, dances } = now,
      { walking, run, over, brisk } = shares,
      swung = shares.arms,
      hipTurn = HIP_TURN * lerp(0.7, 1.2, brisk) * manner.hips * Math.cos(TAU * phase) * walking,
      list = -WALK_LIST * lerp(0.6, 1.25, brisk) * manner.hips * Math.cos(TAU * (phase - DROP_AT)) * walking * (1 - run),
      sway = REST_SWAY * size * rest - WALK_SWAY * size * lerp(1.7, 1, brisk) * manner.sway * (1 - 0.6 * run) * over + now.sway;
    // the feet land close to the line walked, and hold the ground under the hips' sway, turn and list
    stride.wide -= WALK_NARROW * size * manner.narrow * walking * (1 - run);
    stride.sway = sway;
    stride.turn = now.stance + hipTurn;
    stride.list = list;
    stride.half = legs.length ? Math.abs(legs[1].thigh.position.x) : 0;
    const gait = sample(phase, stride),
      // the root is on the ground: the hips list where they are, and are not swung out over it
      off = rig.hipHeight * Math.sin(list);
    root.position.set(
      sway + off * Math.cos(stride.turn),
      gait.hipHeight - rig.hipHeight + dances * (0.015 + 0.01 * Math.sin(phase * TAU)),
      stride.shift - off * Math.sin(stride.turn),
    );
    root.rotation.set(0, stride.turn, list);
    // the shoulders turn against the hips and stay all but level over their list, the body leaning into the walk
    chest.rotation.set(
      (0.035 + manner.lean) * walking + 0.09 * run + manner.stoop,
      -hipTurn - SHOULDER_TURN * swung,
      0.012 * over - 0.9 * list,
    );
    head.rotation.set(
      0.035 + 0.07 * rest + now.down + (manner.chin - manner.lean) * walking - STOOPED_HEAD * manner.stoop,
      now.look * (1 - 0.68 * walking) + SHOULDER_TURN * 0.9 * swung + now.turns,
      0.03 * rest - 0.01 * over,
    );
    for (let i = 0; i < legs.length; i++) {
      const { side, thigh, shin, foot } = legs[i],
        step = side > 0 ? gait.right : gait.left;
      thigh.rotation.set(step.thigh, 0, step.splay);
      shin.rotation.x = step.knee;
      foot.rotation.set(step.foot, side * TOES_OUT - hipTurn, -step.splay - list);
    }
    for (let i = 0; i < arms.length; i++) swing(arms[i], now, manner, now.beside ? Math.max(now.clear, now.beside[i]) : now.clear);
  }

  return { stride, shares, begin, go };
}
