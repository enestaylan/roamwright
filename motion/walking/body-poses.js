/**
 * What a body does that stays where it is, as poses of any skeleton (geometry/bodies/skeleton.js): sit on a seat or on the ground, kneel and tend a
 * fire, ride, hang, turn a crank, go down on the knees and lie fallen. A pose writes the turns of the bones and the root's place; lengths and
 * places are the body's own. The crowd's people and a movement had alone (movement.js) are posed by the same functions.
 *
 * ```js
 * import { bindBody, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
 * import { sitPose } from 'roamwright/motion/walking/body-poses.js';
 *
 * const body = bindBody(skeletonOf({ high: 4 })); // a giant
 * sitPose(body, 0, 0.5); // breath at rest, looking half to one side
 * ```
 *
 * @level part
 * @need a pose of a figure that sits, kneels, rides, hangs or lies
 * @module
 */

import { lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { solveTwoBone } from '../../math/people/two-bone.js';
import { solveBipedLeg } from './biped-leg.js';

/** Standard well crank axle height above ground (metres). */
export const WELL_CRANK = 1.45;
/** Standard well crank handle radius (metres). */
export const WELL_ARM = 0.25;
/** Distance (metres) a crowd figure stands in front of a well crank axle. */
export const WELL_STAND = 0.66;

const WELL_RAISE = 11;
const WELL_DROP = 3.5;
const WELL_TURNS = 7;
const wellState = { angle: 0, up: 0, turning: false };

/**
 * Evaluates a shared well windlass cycle (winding up over 11 s in 7 turns, then lowering over 3.5 s).
 * Returns a shared scratch object `{ angle, up, turning }`.
 *
 * @param {number} t Clock time in seconds.
 * @param {number} phase Per-well phase offset in seconds.
 * @returns {{ angle: number, up: number, turning: boolean }}
 */
export function windlass(t, phase) {
  const cosY = (t + phase) % (WELL_RAISE + WELL_DROP);
  if (cosY < WELL_RAISE) {
    const u = cosY / WELL_RAISE;
    wellState.angle = u * WELL_TURNS * TAU;
    wellState.up = u;
    wellState.turning = true;
  } else {
    const u = sstep(0, 1, (cosY - WELL_RAISE) / WELL_DROP);
    wellState.angle = (1 - u) * WELL_TURNS * TAU;
    wellState.up = 1 - u;
    wellState.turning = false;
  }
  return wellState;
}

const crankReach = [0, 0];

/**
 * Both hands on the handle of a crank before the body, going round with it.
 *
 * @param {import('../../geometry/bodies/skeleton.js').Body} body
 * @param {{ turning: boolean, angle: number }} turning Where the crank is ({@link windlass}).
 * @param {{ stand: number, arm: number, crank: number }} well How far from the crank's axle they stand, its radius and the axle's
 *   height, metres.
 * @param {number} [scale=1] How many times the size of its skeleton the figure is drawn, so that a smaller one reaches up more.
 * @returns {boolean} Whether the crank is turning.
 */
export function crankPose(body, turning, well, scale = 1) {
  if (!turning.turning) return false;
  body.root.rotation.x = 0.12 + 0.06 * Math.cos(turning.angle);
  body.head.rotation.x = 0.2;
  for (const { side, upper, fore, hand, long, at } of body.arms) {
    // the handle from the shoulder, in the figure's own measure; the forearm goes to the middle of the palm on it
    const forward = (well.stand - well.arm * Math.cos(turning.angle)) / scale,
      rise = (well.crank + well.arm * Math.sin(turning.angle)) / scale - at[1],
      onHandle = long[1] + long[2];
    solveTwoBone(crankReach, long[0], onHandle, forward, rise, 0.15 * body.size, long[0] + onHandle - 0.01);
    upper.rotation.set(-crankReach[0], -side * 0.05, -side * 0.12);
    fore.rotation.x = -crankReach[1];
    hand.rotation.set(-0.1, 0, 0);
  }
  return true;
}

/**
 * Hung by the wrists: the arms spread and raised, the head sunk forward, the legs straight.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body
 */
export function hangPose({ root, head, arms, legs }) {
  root.position.set(0, 0, 0);
  root.rotation.set(0.06, 0, 0);
  head.rotation.set(0.55, 0.25, 0.1);
  for (const { side, upper, fore, hand } of arms) {
    upper.rotation.set(0, 0, -side * 1.95);
    fore.rotation.x = -0.12;
    hand.rotation.set(0.3, 0, 0);
  }
  for (const { thigh, shin, foot } of legs) {
    thigh.rotation.set(0.05, 0, 0);
    shin.rotation.x = 0.12;
    foot.rotation.x = 0.55;
  }
}

const WRITHE_SLOW = 0.55;

/**
 * Bound with the wrists over the head, and struggling: the head and one knee come up each in its own time.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body
 * @param {number} t Clock time in seconds.
 * @param {number} phase The figure's own.
 */
export function writhePose({ root, head, arms, legs, size }, t, phase) {
  const lift = Math.max(0, Math.sin(t * WRITHE_SLOW + phase)) ** 2,
    strain = Math.sin(t * WRITHE_SLOW * 1.7 + phase * 1.3),
    knee = Math.max(0, Math.sin(t * WRITHE_SLOW * 0.8 + phase * 0.7));
  root.position.set(0, (-0.02 - 0.03 * knee) * size, 0);
  root.rotation.set(0.04 - 0.05 * lift, 0.09 * strain, 0.05 * strain);
  head.rotation.set(0.62 - 0.6 * lift, 0.35 * Math.sin(t * WRITHE_SLOW * 0.6 + phase * 2), 0.12 * strain);
  for (const { side, upper, fore, hand } of arms) {
    upper.rotation.set(0.08, 0, -side * (2.62 + 0.06 * side * strain));
    fore.rotation.x = -0.25 - 0.15 * lift;
    hand.rotation.set(0.2, 0, 0);
  }
  for (const { side, thigh, shin, foot } of legs) {
    const drawn = side > 0 ? knee : 0.3 * knee;
    thigh.rotation.set(-0.5 * drawn, 0, side * 0.06);
    shin.rotation.x = 0.1 + 0.9 * drawn;
    foot.rotation.x = 0.5 - 0.3 * drawn;
  }
}

const ASTRIDE = 0.47; // how far under a stander's hips a rider's are, over the ground their mount's back is counted from, at a person's size
/**
 * Astride a mount and rocked by its stride. The root stands where a rider of this size has the ground under a saddle as high as
 * a seat; whoever places the figure lifts it to the saddle.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body
 * @param {number} rest The breath's slow sway, -1 to 1.
 * @param {number} shift Where they look, -1 to 1.
 * @param {number} rock How far the stride tips them, forward and back, radians.
 */
export function ridePose({ root, head, arms, legs, size }, rest, shift, rock) {
  root.position.set(0, -ASTRIDE * size, 0);
  root.rotation.set(0.07 + 0.02 * rest + rock, 0.05 * shift, 0);
  head.rotation.set(0.03 - 0.6 * rock, 0.22 * shift, 0);
  for (const { side, thigh, shin, foot } of legs) {
    thigh.rotation.set(-1.0, 0, side * 0.44);
    shin.rotation.x = 1.2;
    foot.rotation.x = -0.12;
  }
  for (const { side, upper, fore, hand } of arms) {
    upper.rotation.set(-0.4, 0, -side * 0.1);
    fore.rotation.x = -0.95;
    hand.rotation.set(-0.1, 0, 0);
  }
}

const FALLEN_ARM = 0.07; // radians a fallen body's upper arms lie behind its trunk: on the ground it lies on
/**
 * Lies as one who fell, laid over the pose they are in: every one of them otherwise, by their own draw. Whoever places the figure tips it over.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body
 * @param {{ ph: number, vary: number, fall: number }} person Their own draws, and how they fell: less than 0 on the face, more on the back.
 * @param {number} blend How far they have come to it, 0 to 1.
 */
export function fallenPose({ root, head, arms, legs }, person, blend) {
  const drawnSide = Math.sin(person.ph * 3.17),
    drawnTilt = Math.cos(person.ph * 5.43),
    faceDown = person.fall < 0;
  root.rotation.x = lerp(root.rotation.x, faceDown ? 0.08 : -0.05, blend);
  root.rotation.y = lerp(root.rotation.y, 0.28 * drawnSide, blend);
  head.rotation.x = lerp(head.rotation.x, faceDown ? -0.25 : 0.22, blend);
  head.rotation.y = lerp(head.rotation.y, (0.55 + 0.35 * Math.abs(drawnTilt)) * (drawnSide >= 0 ? 1 : -1), blend);
  head.rotation.z = lerp(head.rotation.z, 0.18 * drawnTilt, blend);

  // The arms lie on the ground the body lies on, flung out from the sides by different amounts, the elbows barely bent: a little
  // behind the trunk on the back and before it on the face. (Forward of the trunk with the elbows bent, a body on its back held its
  // forearms up in the air.)
  const ground = faceDown ? -FALLEN_ARM : FALLEN_ARM;
  for (const { side, phase, upper, fore } of arms) {
    const first = side < 0,
      out = (first ? -0.3 - 0.95 * person.vary : 0.25 + 1.05 * Math.abs(drawnSide)) * (1 - 0.5 * phase); // (a lower pair less far)
    upper.rotation.set(
      lerp(upper.rotation.x, first ? ground : ground * 1.3, blend),
      lerp(upper.rotation.y, first ? 0.25 * drawnTilt : -0.2 * drawnSide, blend),
      lerp(upper.rotation.z, out, blend),
    );
    fore.rotation.x = lerp(fore.rotation.x, first ? -0.08 - 0.22 * Math.abs(drawnTilt) : -0.1 - 0.24 * person.vary, blend);
  }

  const kneeBend = 0.35 + 0.75 * person.vary;
  for (const { side, thigh, shin } of legs) {
    const first = side < 0,
      drawn = first === drawnSide > 0; // one knee is drawn up, the other leg lies all but straight
    thigh.rotation.set(
      lerp(thigh.rotation.x, drawn ? -kneeBend * 0.55 : first ? -0.08 : -0.1, blend),
      0,
      lerp(thigh.rotation.z, first ? -0.14 - 0.16 * person.vary : 0.14 + 0.16 * Math.abs(drawnTilt), blend),
    );
    shin.rotation.x = lerp(shin.rotation.x, drawn ? kneeBend : first ? 0.15 : 0.18, blend);
  }
}

// The knees and the shins lie on the ground, as thick as a leg is there, and the feet are stretched out behind.
const KNEEL = { thigh: 0.35, shin: 0, foot: 1.05, drop: 0.41, bow: 0.22, head: 0.32 };
const BUCKLES = { from: 0, to: 0.14, until: 0.45, gone: 0.95 }; // shares of the way over at which the knees give, are down, and lie loose

/**
 * The knees of one who goes down, or gets up: they give under the weight before the body goes over them.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body
 * @param {number} over How far over the body is, 0 upright to 1 on the ground.
 */
export function bucklePose({ root, legs, size }, over) {
  const k = sstep(BUCKLES.from, BUCKLES.to, over) * (1 - sstep(BUCKLES.until, BUCKLES.gone, over));
  if (k < 0.01) return;
  root.position.y = lerp(root.position.y, -KNEEL.drop * size, k);
  root.rotation.x = lerp(root.rotation.x, KNEEL.bow, k);
  for (const { thigh, shin, foot } of legs) {
    thigh.rotation.x = lerp(thigh.rotation.x, -KNEEL.thigh - KNEEL.bow, k);
    shin.rotation.x = lerp(shin.rotation.x, Math.PI / 2 + KNEEL.thigh - KNEEL.shin, k);
    foot.rotation.x = lerp(foot.rotation.x, KNEEL.foot, k);
  }
}

const FEED = { arm: [-0.9, 0.06], fore: -0.5, wrist: [0.15, 1.45] };

/**
 * On the knees on open ground, the hands before the thighs ({@link tendFire} has one reach forward to a fire).
 * @param {import('../../geometry/bodies/skeleton.js').Body} body
 * @param {number} rest The breath's slow sway, -1 to 1.
 * @param {number} shift Where they look, -1 to 1.
 */
export function kneelPose({ root, head, arms, legs, size }, rest, shift) {
  const bow = KNEEL.bow + 0.03 * rest;
  root.position.set(0, -KNEEL.drop * size, 0.02 * size);
  root.rotation.set(bow, 0.04 * shift, 0);
  head.rotation.set(KNEEL.head + 0.04 * rest, 0.08 * shift, 0);
  for (const { side, thigh, shin, foot } of legs) {
    thigh.rotation.set(-KNEEL.thigh - bow, 0, side * 0.06);
    shin.rotation.x = Math.PI / 2 + KNEEL.thigh - KNEEL.shin;
    foot.rotation.x = KNEEL.foot;
  }
  for (const { side, upper, fore, hand } of arms) {
    upper.rotation.set(-0.3, -side * 0.1, -side * 0.12);
    fore.rotation.x = -0.75 - 0.04 * rest;
    hand.rotation.set(-0.1, 0, 0);
  }
}

/**
 * The right hand of someone kneeling, reached forward to feed a fire.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Posed by {@link kneelPose}.
 * @param {number} rest The breath's slow sway, -1 to 1.
 */
export function tendFire({ right }, rest) {
  right.upper.rotation.set(FEED.arm[0] + 0.05 * rest, 0, -FEED.arm[1]);
  right.fore.rotation.x = FEED.fore;
  right.hand.rotation.set(FEED.wrist[0], FEED.wrist[1], 0);
}

const GROUND = { drop: 0.77, ankle: 0.42, lean: 0.3, splay: 0.16 };
const _leg = [0, 0];

// A leg of one whose hips are down by `drop`, set with the sole flat on the ground so far before them.
function footDown({ side, thigh, shin, foot }, rig, before, drop, lean, splay) {
  // (the root lies on the ground, and leaning from there it takes the hips a little down with it)
  solveBipedLeg(_leg, rig, before, drop + rig.ankleHeight - rig.hipHeight * Math.cos(lean));
  thigh.rotation.set(_leg[0] - lean, 0, side * splay);
  shin.rotation.x = _leg[1];
  foot.rotation.x = -_leg[0] - _leg[1];
}

/**
 * Sits on the bare ground with the knees drawn up and the forearms resting over them.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Its trunk and limbs are set, by the lengths of its legs (`rig`).
 * @param {number} rest The breath's slow sway, -1 to 1.
 * @param {number} shift Where they look, -1 to 1.
 * @param {number} [below=0] Metres their feet stand lower than where they sit: on a step, on a kerb.
 */
export function groundPose({ root, head, arms, legs, rig, size }, rest, shift, below = 0) {
  const lean = GROUND.lean + 0.03 * rest;
  root.position.set(0, -GROUND.drop * size, 0);
  root.rotation.set(lean, 0.05 * shift, 0);
  head.rotation.set(0.08 + 0.05 * rest, 0.16 * shift, 0.03 * rest);
  for (const leg of legs) footDown(leg, rig, GROUND.ankle * size, GROUND.drop * size - below, lean, GROUND.splay);
  for (const { side, upper, fore, hand } of arms) {
    upper.rotation.set(side > 0 ? -0.55 - 0.04 : -0.55, -side * 0.1, -side * 0.2);
    fore.rotation.x = -0.85 - 0.06 * rest;
    hand.rotation.set(0.1, 0, 0);
  }
}

const SEAT = { drop: 0.47, before: 0.03, lean: 0.16, ankle: 0.47, back: 0.025, splay: 0.1 };

/**
 * Sits on a seat of a common height, the hands on the thighs.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Its trunk and limbs are set, by the lengths of its legs (`rig`).
 * @param {number} rest The breath's slow sway, -1 to 1.
 * @param {number} shift Where they look, -1 to 1.
 */
export function sitPose({ root, head, arms, legs, rig, size }, rest, shift) {
  const lean = SEAT.lean + 0.03 * rest;
  root.position.set(0, -SEAT.drop * size, SEAT.before * size);
  root.rotation.set(lean, 0.06 * shift, 0);
  head.rotation.set(0.12 + 0.05 * rest, 0.18 * shift, 0.03 * rest);
  for (const leg of legs) footDown(leg, rig, (SEAT.ankle - leg.side * SEAT.back) * size, SEAT.drop * size, lean, SEAT.splay); // (no two feet alike)
  for (const { side, upper, fore, hand } of arms) {
    upper.rotation.set(side > 0 ? -0.62 - 0.04 : -0.62, -side * 0.12, -side * 0.16);
    fore.rotation.x = -0.95 - 0.08 * rest;
    hand.rotation.set(-0.2, 0, 0);
  }
}

/** How far over one who has fallen lies, radians, and how high their middle lies then over the ground they stood on, metres at a person's size. */
export const FALLEN = Object.freeze({ tilt: 1.5, lift: 0.14 });

/**
 * Tips a whole body over from the feet, as one falls. (Whoever places a figure by a matrix of its own tips that: rendering/people/crowd-update.js.)
 * @param {import('../../geometry/bodies/skeleton.js').Body} body
 * @param {number} over How far over, 0 upright to 1 on the back; less than 0 on the face.
 */
export function tipOver({ root, size }, over) {
  const by = -FALLEN.tilt * over,
    { x, y, z } = root.position,
    sin = Math.sin(by),
    cos = Math.cos(by);
  root.position.set(x, y * cos - z * sin + FALLEN.lift * size * Math.abs(over), y * sin + z * cos);
  root.rotation.x += by;
}
