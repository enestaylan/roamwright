/**
 * A rider and the horse under them: the rider sits the horse's stride, lifted by it, rocked by each beat of it, banking and
 * turning the shoulders into rein turns, and leaning into its speed, while the horse stays on the ground under them, and the
 * reins run to the rider's fists. A rider can be put on foot, with the horse standing beside them to be mounted
 * (figure-mount-up.js). The horse is the engine's (rendering/animals/animal-horse-figure.js, motion/animals/animal-bearing.js): an actor's
 * `mount` is { y: the saddle's height in metres, H: the horse's figure }. Speeds are metres a second, angles radians.
 *
 * ```js
 * const mounts = createFigureMount({ ground: groundAt });
 * ```
 *
 * @level part
 * @need a rider who moves with the horse under him and leans into its turns
 * @module
 */
import * as THREE from 'three';
import { cycleDelta } from '../../math/numbers/periodic.js';
import { TAU, clamp, sstep } from '../../math/numbers/scalar.js';
import { BONE, rememberBoneRest, restoreBoneRest } from '../animals/quadruped-rig.js';
import { horsePose } from '../animals/animal-bearing.js';
import { carryIrons } from './figure-astride.js';
import { horseByRider } from '../walking/figure-round-horse.js';
import { gripPlace } from './figure-grip.js';
import { FIGURE_ACTS } from './figure-acts.js';
import { HAS_RIGHT } from './figure-act-moments.js';
import { createMountActions } from './mount-actions.js';
import { standingAct } from '../animals/horse-action.js';
import { POSE_LIE, POSE_TRUNK } from '../bodies/figure-pose-table.js';
import { acrossOf } from '../bodies/body-side.js';

const RIDER_ROCK = 0.035, // how far a rider's trunk rocks with each beat of the horse's stride, and leans into a gallop
  RIDER_LEAN = 0.1,
  RIDER_STILL = 0.25, // metres a second under which the horse is not going anywhere and the rider sits still
  GALLOP = 7, // metres a second at which a rider leans in fully
  CANTER = [3.2, 4.6], // metres a second over which the horse goes into its canter, and its rider into the canter's rocking
  SADDLE_FOLLOW = 0.85,
  HOOF_BEATS = 4; // hooves striking the ground in each stride, heard at every quarter of it

/**
 * How far a rider's trunk leans forward (radians) over a horse at `speed` (metres a second) whose stride is at phase ph and
 * whose back has pitched by `pitch`: at a walk and a trot the rider is nodded by each beat; at a canter the seat swings with
 * the saddle as the horse's back rocks fore and aft, once a stride; and the faster, the more they lean into it. For a crowd's
 * riders too.
 * @param {number} ph - The stride's phase, 0 to 1.
 * @param {number} pitch - The horse's back's pitch, radians.
 * @param {number} speed - Metres a second.
 * @returns {number} Radians forward.
 */
function riderLean(ph, pitch, speed) {
  const canter = sstep(CANTER[0], CANTER[1], speed);
  return (
    RIDER_ROCK * (1 - canter) * Math.sin(ph * TAU * 2 + 0.6) + RIDER_LEAN * Math.min(1, speed / GALLOP) + pitch * SADDLE_FOLLOW * canter
  );
}
// A rider who rises again (sent home after a scene) is back in the saddle.
function remount(a) {
  carryHorse(a, a.loose);
  a.mount = a.loose;
  a.loose = null;
}
/**
 * Takes a rider's horse (the record an actor keeps of it) out from under their figure, to stand in the world where it is.
 * @param {object} a - The rider.
 * @param {{H: {mesh: THREE.Object3D}}} horse - The horse's record.
 */
function standHorse(a, horse) {
  const mesh = horse.H.mesh;
  if (mesh.parent !== a.group) return;
  horse.size = mesh.scale.x; // its size under this rider (rendering/people/figure-skeleton.js), for when it is carried again
  a.group.parent.attach(mesh);
}
/**
 * Puts a rider's horse back under the figure, which carries it.
 * @param {object} a - The rider.
 * @param {{H: {mesh: THREE.Object3D}, size?: number}} horse - The horse's record.
 */
function carryHorse(a, horse) {
  const mesh = horse.H.mesh;
  if (mesh.parent === a.group) return;
  a.group.add(mesh);
  mesh.position.set(0, 0, 0);
  mesh.rotation.set(0, 0, 0);
  mesh.scale.setScalar(horse.size ?? 1);
}
const LIE_TURN = 1.5; // how far an upright figure tips as it goes down (figure-body-place.js)
/**
 * The horse undoes what lifts and leans its rider's figure (which carries it), so it stands on the ground under them, while
 * the rider leans inward with the horse's banking barrel around curves; a rider on foot beside the horse holds its reins.
 * @param {object} a - The rider.
 * @param {object} work - The frame's work record (figure-pose.js).
 */
function horseUnderRider(a, work) {
  if (a.beside && !a.mounting) {
    if (work.horseHands === false) return;
    // A dismounted rider standing right beside their mount holds the reins near the withers when free-handed.
    const bones = a.beside.H.rig.bones,
      ends = bones[BONE.crest];
    rememberBoneRest(ends);
    const nearHand = acrossOf(a) < 0 ? a.handR : a.handL; // the one at the horse's side, the rider's right
    if (nearHand && !a.carryingProp && a.pose === 'idle') {
      _hand.setFromMatrixPosition(nearHand.matrixWorld);
      if (Math.hypot(_hand.x - a.beside.x, _hand.z - a.beside.z) < 0.95) {
        _hand.y -= FIST;
        ends.position.copy(bones[BONE.chest].worldToLocal(_hand));
        return;
      }
    }
    restoreBoneRest(ends);
    return;
  }
  if (!a.mount) return;
  if (a.mounting) {
    reinsInHands(a); // getting up or down: the horse stands in the world, not under the figure
    return;
  }
  const horse = a.mount.H.mesh,
    horseRig = a.mount.H.rig,
    pose = a.cur;
  if (a.root && Math.abs(horseRig.bank) > 1e-5) {
    const bank = acrossOf(a) * horseRig.bank;
    a.root.rotation.z += bank * 0.9;
    a.root.position.x += (-a.mount.y * Math.sin(bank)) / work.size;
  }
  // The figure leans about the rider's origin: the horse is set back straight under it, so that its hooves stay where they stand.
  const down = (work.bob + work.rise * work.size) / work.size,
    lean = pose[POSE_TRUNK] - pose[POSE_LIE] * LIE_TURN + work.lean;
  horse.position.y = -down * Math.cos(lean);
  horse.position.z = down * Math.sin(lean);
  horse.rotation.x = -lean;
  if (work.horseHands !== false) reinsInHands(a, work.act);
}
// The reins' ends go where the rider's fists are (between the two, a little below the wrists), as the figure was placed last frame.
const REIN = 0.012, // metres: half the girth of the reins gathered in a fist
  FIST = 0.06, // metres below the wrist that the reins pass through the fist
  _hand = new THREE.Vector3(),
  _other = new THREE.Vector3();
function reinsInHands(a, act) {
  const bones = a.mount.H.rig.bones,
    ends = bones[BONE.crest];
  rememberBoneRest(ends);
  if (!a.handL || !a.handR) return;
  const bend = a.gripL && a.gripR;
  if (bend) {
    gripPlace(a.gripL, a.handL, REIN, _hand);
    gripPlace(a.gripR, a.handR, REIN, _other);
  } else {
    _hand.setFromMatrixPosition(a.handL.matrixWorld);
    _other.setFromMatrixPosition(a.handR.matrixWorld);
  }
  // A rider raising a drink gathers the reins in the free hand.
  if (act && a.act?.A === FIGURE_ACTS.drink) _hand.lerp(_other, 0.5 * (1 - act[HAS_RIGHT]));
  else _hand.add(_other).multiplyScalar(0.5);
  if (!bend) _hand.y -= FIST;
  ends.position.copy(bones[BONE.chest].worldToLocal(_hand));
}
const FLAT = () => 0,
  SILENT = () => {};
/**
 * Riders of a world's people.
 * @param {object} [options]
 * @param {function(number, number): number} [options.ground] - The ground's height (metres) at (x, z), under a horse's hooves;
 *   flat at 0 by default.
 * @param {function(number, number, number, number): void} [options.hoofbeat] - Heard at each hoof's fall of a ridden horse
 *   going anywhere: (x, y, z, speed), metres and metres a second; silent by default.
 * @param {Function} [options.reachArm] Arm IK for a figure leading a horse.
 * @param {object} [options.hands] Figure hand placement and grip helpers.
 * @param {function(object, object): boolean} [options.fall] The figures' own fall (figure-fall.js); without it a rider killed is laid down.
 * @param {function(number, number, number): boolean} [options.collide] Whether a circle at (x, z) meets something solid: it stops a horse
 *   that has lost its rider.
 * @returns {object} rideMount(a, work, dt, t): the frame's step for a rider (and a horse a
 *   rider fell from or got down from); setAfoot(a, afoot): a rider on foot for a scene (true: the horse not drawn; 'beside':
 *   the horse stands at the rider's right, to be mounted from its left), or back in the saddle (false). actions holds the scene cue hooks.
 */
function createFigureMount({ ground = FLAT, hoofbeat = SILENT, reachArm = SILENT, hands, fall, collide } = {}) {
  const actions = createMountActions({ ground, standHorse, reachArm, hands, fall, collide });
  // A rider killed falls from the saddle by their own weight (figure-fall.js). One killed while getting into it, or who has no bones to
  // fall with, is let go of where they are; the horse stands in the world then.
  function keepSaddle(a) {
    const dead = a.pose === 'dead';
    if (dead && a.mount && a.group.parent && !fall(a, { start: 'faint', outcome: 'dead' })) {
      a.loose = a.mount;
      a.mount = null;
      if (!a.mounting) standHorse(a, a.loose);
    } else if (!dead && a.loose && !a.falls) remount(a);
  }
  function hoofSound(horse, x, y, z, speed) {
    if (speed <= RIDER_STILL) return;
    const rig = horse.H.rig,
      beat = Math.floor(rig.ph * HOOF_BEATS);
    if (beat === rig.beat) return;
    rig.beat = beat;
    hoofbeat(x, y, z, speed);
  }
  // A rider's empty hands close on the reins, and each lets go for whatever else it does: an act of its arm, a word said with
  // the right hand, getting up and down.
  function holdReins(a, work) {
    const riding = !!a.mount && !a.mounting && !a.carryingProp && work.horseHands,
      left = riding && !a.act?.A.left,
      right = riding && !work.talking && !a.act?.A.right;
    if (left !== a.reinL) a.reinL = left ? hands.closeHand(a, REIN, false, true) : (hands.openHand(a, true), false);
    if (right !== a.reinR) a.reinR = right ? hands.closeHand(a, REIN) : (hands.openHand(a), false);
  }
  function rideMount(a, work, dt, t) {
    const body = actions.isCarriedBody(a);
    if (!body) keepSaddle(a);
    work.horseHands = !body;
    if (work.human && hands) holdReins(a, work);
    const detached = a.loose || a.beside;
    if (detached) {
      const action = actions.actionOf(a, detached),
        moving = action && action.kind !== 'idle',
        pace = moving ? action.speed : 0;
      work.horseHands = !moving;
      const free = moving || !detached.H.rig.seed ? action : standingAct(detached.H.rig.seed, t); // left to itself, it shakes or rubs its face
      horsePose(detached.H, dt, t, pace, null, moving && !(action.fall?.over > 0) ? ground : null, free);
      if (moving) hoofSound(detached, detached.x, detached.H.mesh.position.y, detached.z, pace);
    }
    if (!a.mount) return;
    const horseRig = a.mount.H.rig,
      action = actions.actionOf(a, a.mount);
    work.bob = horsePose(a.mount.H, dt, t, a.speed, a, ground, action);
    carryIrons(a.mount.H);
    if (action?.kind === 'rear') work.lean += horseRig.pitch * 0.48;
    // Rider cues rein turns slightly through the shoulders whether wheeling in place or riding at speed.
    const turnLead = Number.isNaN(a.turn) ? 0 : cycleDelta(a.yaw, a.turn, TAU);
    work.twist += acrossOf(a) * clamp(turnLead * 0.16 + horseRig.yawRate * 0.085, -0.18, 0.18);
    if (a.speed <= RIDER_STILL) return;
    hoofSound(a.mount, a.x, a.y, a.z, a.speed);
    work.lean += riderLean(horseRig.ph, horseRig.pitch, a.speed);
  }
  // Puts a rider on foot for a scene, or back in the saddle: on foot the horse is not drawn and the figure stands as anyone
  // does, unless `afoot` is 'beside': the horse then stands at the rider's right, so that they are at its left, to mount it (a scene's 'mount' step).
  function setAfoot(a, afoot) {
    actions.reset(a);
    a.rounding = null;
    if (a.loose) remount(a);
    if (a.mounting || a.beside) {
      // a scene left them getting up or down, or standing by their horse: back in the saddle before anything else
      const horse = a.mount || a.beside;
      carryHorse(a, horse);
      a.mount = horse;
      a.mounting = a.beside = null;
    }
    a.steed ??= a.mount;
    if (!a.steed) return;
    a.mount = afoot ? null : a.steed;
    a.steed.H.mesh.visible = afoot !== true;
    if (afoot === 'beside' && a.group.parent) {
      const horse = a.steed,
        mesh = horse.H.mesh;
      standHorse(a, horse);
      Object.assign(horse, horseByRider(a));
      mesh.position.set(horse.x, ground(horse.x, horse.z), horse.z);
      mesh.rotation.set(0, horse.yaw, 0);
      mesh.updateMatrixWorld(true);
      a.beside = horse;
    }
    const ends = a.steed.H.rig.bones[BONE.crest];
    if (afoot) restoreBoneRest(ends); // the reins back over the withers
  }

  return { rideMount, setAfoot, actions };
}

export { carryHorse, createFigureMount, horseUnderRider, riderLean, standHorse };
