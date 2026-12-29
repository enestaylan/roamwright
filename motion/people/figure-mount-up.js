/**
 * Getting into the saddle and down from it. A rider mounts from the horse's left, its near side: turns to the horse, sets the near foot in the stirrup
 * with both hands on the saddle, rises on that leg until they stand in the stirrup, leaning over the horse's back, swings the
 * far leg over the croup and settles into the seat; getting down is the same the other way round. The horse stands in the
 * world meanwhile, not carried by its rider's figure, and a rider who has got down leaves it standing there (`a.beside`) until
 * they mount again or the scene ends.
 *
 * The way up is a row of moments (KEYS, at the shares AT of the whole), each a place beside or over the horse and the limbs'
 * angles there; between them the figure eases from one to the next. Before the rider is astride (ASTRIDE_FROM) the figure is
 * posed as someone on foot, after it as a rider (figure-pose.js), and these moments are laid over either as far as `hold`
 * says: wholly through the middle, where the one gives way to the other, not at all at the ends. Lengths are metres beside
 * the horse and figure units in the body; angles radians.
 *
 * ```js
 * const isThere = byTheStirrup({ x: 0, z: 0, yaw: 0 }, 0.7, 0.2); // whether the foot reaches it from here
 * ```
 *
 * @level part
 * @need a rider who mounts and gets down from the horse
 * @module
 */
import { Vector3 } from 'three';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { newFeet } from '../walking/biped-foot-path.js';
import { ANKLE } from '../../geometry/bodies/figure-bones.js';
import { POSE_TRUNK } from '../bodies/figure-pose-table.js';
import { saddleHips } from './figure-seat.js';
import { carryHorse, standHorse } from './figure-mount.js';
import { BY_SADDLE, fromHorse, goRoundHorse, stepRound } from '../walking/figure-round-horse.js';
import { acrossOf } from '../bodies/body-side.js';

const UP_TAKES = 2.7, // seconds to mount, and to get down
  DOWN_TAKES = 2.3,
  ASTRIDE_FROM = 0.45, // the share of the way up from which the rider is in the saddle's keeping
  AT = [0, 0.2, 0.29, 0.45, 0.7, 0.88, 1], // on the ground; a foot in the stirrup; sunk on the other leg to spring from it; standing in the stirrup; a leg over the croup; coming down into the seat; seated
  KEYS = {
    side: [0.62, 0.6, 0.56, 0.38, 0.12, 0, 0], // to the left of the horse's middle
    ahead: [0.12, 0.12, 0.11, 0.08, 0.02, 0, 0], // forward of the saddle
    turn: [-1.2, -1.2, -1.16, -0.95, -0.3, 0, 0], // turned toward the horse from the way it faces
    up: [0, 0, -0.07, 0.3, 0.24, 0.05, 0], // metres the figure is lifted: above its standing height, then above its seat
    lean: [0, 0.12, 0.3, 0.38, 0.3, 0.1, 0], // the trunk forward, over the horse's back
    thighNear: [0, -1.3, -1.42, -0.3, -0.75, -1.1, -1.1], // the near leg: up to the stirrup, straightening as it lifts the body, then bent astride
    kneeNear: [0, 1.45, 1.6, 0.4, 0.9, 0.9, 0.9],
    outNear: [0, 0, 0, -0.05, -0.3, -0.5, -0.55],
    thighFar: [0, 0.05, -0.3, 0.3, 0.75, -0.5, -1.1], // the far leg: pushing off, trailing, swung back and out over the croup, down astride
    kneeFar: [0, 0.1, 0.62, 0.25, 0.5, 0.8, 0.9],
    outFar: [0, 0, 0, 0.1, 1.3, 0.9, 0.55],
    hold: [0, 1, 1, 1, 1, 0.5, 0], // how far these moments are laid over the pose under them, and the hands on the saddle
    hands: [0, 1, 1, 1, 1, 0.4, 0],
  },
  HANDS = { arm: [-1.05, -0.9], fore: [-0.7, -0.85], out: 0.14 }, // both hands on the saddle, the near one on the pommel: upper arms and elbows [near, far], and how far out
  TRAILING_FOOT = 0.25, // the far foot hangs a little while it is in the air
  FOOT_BENDS = [-0.8, 1.2],
  IN_REACH = 0.75, // metres from the stirrup's place within which a rider needs no walk to it
  WALKS_UP = 2.5, // seconds a rider would take for that walk, where the way is short enough
  FAR_STANDS = [0.31, 0.4], // the shares of the way up over which the far foot leaves the ground, and the near one
  NEAR_STANDS = [0.03, 0.2],
  LEAVES_GROUND = [0.2, 0.45], // and over which the height goes from the ground the rider stands on to the horse's
  COMES_TO = 0.2; // the share of the way up over which a rider who stood elsewhere beside the horse comes to the stirrup

// A row of KEYS at share u of the way up: a curve through its moments that does not halt at each (Catmull and Rom's).
function keyed(row, u) {
  let i = 0;
  while (i < AT.length - 2 && u >= AT[i + 1]) i++;
  const t = (u - AT[i]) / (AT[i + 1] - AT[i]),
    before = row[Math.max(0, i - 1)],
    from = row[i],
    to = row[i + 1],
    after = row[Math.min(AT.length - 1, i + 2)];
  return from + 0.5 * t * (to - before + t * (2 * before - 5 * from + 4 * to - after + t * (3 * (from - to) + after - before)));
}
// The place `side` metres to a horse's left and `ahead` of its saddle, turned by `turn` from the way it faces.
function beside(horse, side, ahead, turn) {
  const cy = Math.cos(horse.yaw),
    sy = Math.sin(horse.yaw);
  return { x: horse.x + side * cy + ahead * sy, z: horse.z - side * sy + ahead * cy, yaw: horse.yaw + turn };
}
/**
 * Where a rider who gets down is after a while, for what has to know it without posing them: a scene's forecast.
 * @param {{ x: number, z: number, yaw: number }} horse - Where it stands, metres and radians.
 * @param {number} seconds - Since they began.
 * @returns {{ x: number, z: number, yaw: number, astride: boolean, over: boolean }} Their place; whether the saddle still has them,
 *   and whether they are down.
 */
export function placeGettingDown(horse, seconds) {
  const u = clamp(1 - seconds / DOWN_TAKES, 0, 1);
  return { ...beside(horse, keyed(KEYS.side, u), keyed(KEYS.ahead, u), keyed(KEYS.turn, u)), astride: u >= ASTRIDE_FROM, over: u === 0 };
}
/**
 * Whether a rider on foot stands where they can put a foot in the stirrup of the horse beside them.
 * @param {{ x: number, z: number, yaw: number }} horse
 * @param {number} x - Where the rider stands, metres.
 * @param {number} z
 * @returns {boolean}
 */
export function byTheStirrup(horse, x, z) {
  const [across, ahead] = fromHorse(horse, x, z);
  return across >= -0.1 && Math.hypot(across - BY_SADDLE[0], ahead - BY_SADDLE[1]) <= IN_REACH;
}
/**
 * Where a rider who gets up is after a while, as `placeGettingDown` has one who gets down.
 * @param {{ x: number, z: number, yaw: number }} horse
 * @param {{ x: number, z: number, yaw: number }} from - Where they stood as they began.
 * @param {number} seconds - Since then.
 * @returns {{ x: number, z: number, yaw: number, astride: boolean, over: boolean }} Their place; whether the saddle has them yet, and
 *   whether they are seated.
 */
export function placeGettingUp(horse, from, seconds) {
  const u = clamp(seconds / UP_TAKES, 0, 1),
    come = sstep(0, COMES_TO, u),
    [side, ahead] = fromHorse(horse, from.x, from.z),
    turn = from.yaw - horse.yaw,
    near = turn - Math.round(turn / TAU) * TAU;
  return {
    ...beside(horse, lerp(side, keyed(KEYS.side, u), come), lerp(ahead, keyed(KEYS.ahead, u), come), lerp(near, keyed(KEYS.turn, u), come)),
    astride: u >= ASTRIDE_FROM,
    over: u === 1,
  };
}
// Puts an actor somewhere else at once: a place it has not walked or turned to.
function setPlace(a, { x, z, yaw }) {
  a.x = a.px = x;
  a.z = a.pz = z;
  a.yaw = yaw;
  a.turn = NaN;
}
/**
 * The rider gets down: the horse stays where it stands.
 * @param {object} a - A mounted actor (`mount`); `mounting` is set while it lasts.
 */
function getDown(a) {
  if (!a.mount || a.mounting) return;
  const horse = a.mount;
  a.steed ??= horse;
  standHorse(a, horse);
  horse.x = a.x;
  horse.z = a.z;
  horse.yaw = a.yaw;
  a.move = null;
  const mounting = { u: 1, up: false, side: 0, ahead: 0, turn: 0, side0: 0, ahead0: 0, turn0: 0, seated: true, stand: null };
  mounting.stand = beside(horse, KEYS.side[0], KEYS.ahead[0], KEYS.turn[0]);
  a.mounting = mounting;
}
/**
 * Sends a rider on foot to the stirrup of their horse, to mount there.
 * @param {object} a - The actor; `rounding` is set until they are there.
 * @param {object} horse
 */
export function walkUp(a, horse) {
  a.move = null;
  goRoundHorse(a, horse, BY_SADDLE[0], BY_SADDLE[1], true, WALKS_UP);
  a.rounding.mounts = true;
}
/**
 * The rider mounts the horse that stands beside them (`a.beside`), from its left side; one at its right goes round its head first, and one
 * farther off walks up to it (`a.rounding`, in place of any other way round it they are on): they are up when `mountOnceRound` has seen them there.
 * @param {object} a - The actor; `mounting` is set while it lasts.
 */
function getUp(a) {
  const horse = a.beside;
  if (!horse || a.mounting || a.rounding?.mounts) return;
  a.rounding = null;
  if (!byTheStirrup(horse, a.x, a.z)) {
    walkUp(a, horse);
    return;
  }
  const cy = Math.cos(horse.yaw),
    sy = Math.sin(horse.yaw),
    dx = a.x - horse.x,
    dz = a.z - horse.z,
    turn = a.yaw - horse.yaw;
  a.mounting = {
    u: 0,
    up: true,
    side: 0,
    ahead: 0,
    turn: 0,
    side0: dx * cy - dz * sy,
    ahead0: dx * sy + dz * cy,
    turn0: turn - Math.round(turn / TAU) * TAU,
    seated: false,
    stand: { x: a.x, z: a.z, yaw: a.yaw },
  };
  a.move = null;
}
/**
 * One frame of a figure on its way round its horse, which gets up into the saddle there if that is what it went for.
 * @param {object} a - The actor, with `rounding`.
 * @param {number} dt - Seconds since the last frame.
 */
function mountOnceRound(a, dt) {
  const { mounts, horse } = a.rounding;
  if (a.beside !== horse)
    a.rounding = null; // the horse is gone from there
  else if (stepRound(a, dt) && mounts) getUp(a);
}
/**
 * One frame of the way up or down, laid over the figure as the frame's steps have posed it (after the arms are placed, before
 * the body is): the legs, the feet, the hands on the saddle, the trunk's lean and the figure's height.
 * @param {object} a - The actor.
 * @param {object} work - The frame's work record (figure-pose.js).
 * @param {number} dt - Seconds since the last frame.
 */
function mounting(a, work, dt) {
  const mounting = a.mounting;
  if (!mounting) return;
  if (a.pose === 'dead') {
    a.mounting = null; // killed on the way: the body falls where it is, and the horse stands (figure-mount.js)
    return;
  }
  mounting.u = clamp(mounting.u + (mounting.up ? dt / UP_TAKES : -dt / DOWN_TAKES), 0, 1);
  const u = mounting.u,
    astride = u >= ASTRIDE_FROM;
  if (astride && !a.mount) {
    a.mount = a.beside; // the saddle takes its rider,
    a.beside = null;
  } else if (!astride && a.mount) {
    a.beside = a.mount; // or lets them go
    a.mount = null;
  }
  const horse = a.mount || a.beside,
    hold = clamp(keyed(KEYS.hold, u), 0, 1),
    hands = clamp(keyed(KEYS.hands, u), 0, 1),
    come = mounting.up ? sstep(0, COMES_TO, u) : 1,
    thigh = keyed(KEYS.thighNear, u),
    knee = keyed(KEYS.kneeNear, u),
    lean = keyed(KEYS.lean, u) - a.cur[POSE_TRUNK];
  mounting.side = lerp(mounting.side0, keyed(KEYS.side, u), come);
  mounting.ahead = lerp(mounting.ahead0, keyed(KEYS.ahead, u), come);
  mounting.turn = lerp(mounting.turn0, keyed(KEYS.turn, u), come);
  work.lean = lerp(work.lean, lean, hold);
  work.rise = lerp(work.rise, saddleHips(horse, work.size) * sstep(ASTRIDE_FROM, 1, u) + keyed(KEYS.up, u) / work.size, hold);
  // the horse is at the rider's right as they mount: the near limbs are the body's left ones, by whichever name (body-side.js)
  const mirror = acrossOf(a),
    { armL, armR, footL, footR, foreL, foreR, legL, legR, shinL, shinR } = a,
    [legNear, shinNear, footNear, armNear, foreNear] = mirror < 0 ? [legL, shinL, footL, armL, foreL] : [legR, shinR, footR, armR, foreR],
    [legFar, shinFar, footFar, armFar, foreFar] = mirror < 0 ? [legR, shinR, footR, armR, foreR] : [legL, shinL, footL, armL, foreL];
  legNear.rotation.x = lerp(legNear.rotation.x, thigh, hold);
  shinNear.rotation.x = lerp(shinNear.rotation.x, knee, hold);
  legNear.rotation.z = lerp(legNear.rotation.z, mirror * -keyed(KEYS.outNear, u), hold);
  legFar.rotation.x = lerp(legFar.rotation.x, keyed(KEYS.thighFar, u), hold);
  shinFar.rotation.x = lerp(shinFar.rotation.x, keyed(KEYS.kneeFar, u), hold);
  legFar.rotation.z = lerp(legFar.rotation.z, mirror * -keyed(KEYS.outFar, u), hold);
  // the near sole lies level in the stirrup; the far foot hangs
  footNear.rotation.x = lerp(
    footNear.rotation.x,
    clamp(-(a.cur[POSE_TRUNK] + work.lean + thigh + knee), FOOT_BENDS[0], FOOT_BENDS[1]),
    hold,
  );
  footFar.rotation.x = lerp(footFar.rotation.x, TRAILING_FOOT, hold);
  armNear.rotation.x = lerp(armNear.rotation.x, HANDS.arm[0], hands);
  armFar.rotation.x = lerp(armFar.rotation.x, HANDS.arm[1], hands);
  armFar.rotation.z = lerp(armFar.rotation.z, mirror * HANDS.out, hands);
  armNear.rotation.z = lerp(armNear.rotation.z, mirror * -HANDS.out, hands);
  foreNear.rotation.x = lerp(foreNear.rotation.x, HANDS.fore[0], hands);
  foreFar.rotation.x = lerp(foreFar.rotation.x, HANDS.fore[1], hands);
}
const _ankle = new Vector3(),
  _ball = new Vector3();
// Both feet at their place under the body, until the way down is done: the pose still has the thighs of a seat to lose, and the
// stride would drag the feet after them over the ground.
function standFeet(a) {
  const feet = (a.feet ??= newFeet(0, 0, 0));
  for (const i of [0, 2, 4, 18, 20, 22]) feet[i] = feet[i + 1] = 0;
}
// Turns a foot that stands `stood` of the way (0 to 1) until its sole lies along the ground.
function layFoot(a, foot, toes, stood, ground) {
  if (!stood) return;
  foot.updateWorldMatrix(true, true);
  _ankle.setFromMatrixPosition(foot.matrixWorld);
  _ball.setFromMatrixPosition(toes.matrixWorld);
  const long = Math.hypot(_ball.x - _ankle.x, _ball.z - _ankle.z),
    falls = ground(_ankle.x, _ankle.z) - ground(_ball.x, _ball.z) + ANKLE * a.group.scale.y;
  foot.rotation.x += (Math.atan2(falls, long) - Math.atan2(_ankle.y - _ball.y, long)) * stood;
}
/**
 * Sets the figure beside or over its horse once the body is placed, and ends the way when it is done. The rider's own place is
 * where they stand beside the horse until they are astride, and the horse's from then on, so the legs of one on foot stand on
 * the ground there, which may lie higher or lower than the horse's; each foot keeps to where it stands for as long as it does.
 * @param {object} a - The actor.
 * @param {function(number, number): number} ground - The ground's height (metres) at (x, z).
 * @param {function(object, number, number): void} keepLegs - Keeps the feet named left and right to where they stand, each 0 to
 *   1 (legs-over-ground.js).
 */
function placeMounting(a, ground, keepLegs) {
  const mounting = a.mounting;
  if (!mounting) return;
  const g = a.group,
    horse = a.mount || a.beside,
    { x, z, yaw } = beside(horse, mounting.side, mounting.ahead, mounting.turn),
    under = a.fixY === null ? ground : () => a.fixY;
  g.position.x += x - a.x;
  g.position.z += z - a.z;
  g.position.y +=
    lerp(under(mounting.stand.x, mounting.stand.z), under(horse.x, horse.z), sstep(LEAVES_GROUND[0], LEAVES_GROUND[1], mounting.u)) - a.y;
  g.rotation.y += yaw - a.yaw;
  if (!mounting.seated) {
    const far = 1 - sstep(FAR_STANDS[0], FAR_STANDS[1], mounting.u),
      near = 1 - sstep(NEAR_STANDS[0], NEAR_STANDS[1], mounting.u);
    if (!mounting.up) standFeet(a);
    const nearIsLeft = acrossOf(a) < 0, // the near foot is the body's left, by whichever name (body-side.js)
      left = nearIsLeft ? near : far,
      right = nearIsLeft ? far : near;
    keepLegs(a, left, right);
    layFoot(a, a.footL, a.toesL, left, under);
    layFoot(a, a.footR, a.toesR, right, under);
  }
  if (!!a.mount !== mounting.seated) {
    mounting.seated = !mounting.seated;
    setPlace(a, mounting.seated ? horse : mounting.stand);
  }
  if (mounting.up ? mounting.u < 1 : mounting.u > 0) return;
  a.mounting = null;
  if (mounting.up) carryHorse(a, a.mount);
}

export { getDown, getUp, mountOnceRound, mounting, placeMounting };
