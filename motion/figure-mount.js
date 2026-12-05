/**
 * A rider and the horse under them: the rider sits the horse's stride, lifted by it, rocked by each beat of it, banking and
 * turning the shoulders into rein turns, and leaning into its speed, while the horse stays on the ground under them, and the
 * reins run to the rider's fists. A rider can be put on foot, with the horse standing beside them to be mounted
 * (figure-mount-up.js). The horse is the engine's (rendering/animal-horse-figure.js, motion/animal-bearing.js): an actor's
 * `mount` is { y: the saddle's height in metres, H: the horse's figure }. Speeds are metres a second, angles radians.
 * @module
 */
import * as THREE from 'three';
import { cycleDelta } from '../math/periodic.js';
import { TAU, clamp, sstep } from '../math/scalar.js';
import { BONE } from './quadruped.js';
import { horsePose } from './animal-bearing.js';
import { FIGURE_ACTS, HAS_RIGHT } from './figure-acts.js';
import { createMountActions } from './mount-actions.js';
import { LIE, TRUNK } from './figure-pose-table.js';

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
// A rider killed falls from the saddle and the horse is left standing where it was, no longer carried by the figure (which
// lying down tipped the horse onto its end); a rider who rises again (sent home after a scene) is back in the saddle.
function keepSaddle(a) {
  const dead = a.pose === 'dead';
  if (dead && a.mount && a.group.parent) {
    a.loose = a.mount;
    a.mount = null;
    if (!a.mounting) standHorse(a, a.loose); // (one killed while mounting: it stands in the world already)
  } else if (!dead && a.loose) remount(a);
}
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
  horse.size = mesh.scale.x; // its size under this rider (rendering/figure-skeleton.js), for when it is carried again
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
 * @param {object} w - The frame's work record (figure-pose.js).
 */
function horseUnderRider(a, w) {
  if (a.beside && !a.mounting) {
    if (w.horseHands === false) return;
    // A dismounted rider standing right beside their mount holds the reins near the withers when free-handed.
    const B = a.beside.H.rig.bones,
      ends = B[BONE.crest];
    ends.userData.rest ??= ends.position.clone();
    const nearHand = a.handR || a.handL;
    if (nearHand && !a.carryingProp && a.pose === 'idle') {
      _hand.setFromMatrixPosition(nearHand.matrixWorld);
      if (Math.hypot(_hand.x - a.beside.x, _hand.z - a.beside.z) < 0.95) {
        _hand.y -= FIST;
        ends.position.copy(B[BONE.chest].worldToLocal(_hand));
        return;
      }
    }
    if (ends.userData.rest) ends.position.copy(ends.userData.rest);
    return;
  }
  if (!a.mount) return;
  if (a.mounting) {
    reinsInHands(a); // getting up or down: the horse stands in the world, not under the figure
    return;
  }
  const horse = a.mount.H.mesh,
    Q = a.mount.H.rig,
    pose = a.cur;
  if (a.root && Math.abs(Q.bank) > 1e-5) {
    a.root.rotation.z += Q.bank * 0.9;
    a.root.position.x += (-a.mount.y * Math.sin(Q.bank)) / w.size;
  }
  horse.position.y = -(w.bob + w.rise * w.size) / w.size;
  horse.rotation.x = -(pose[TRUNK] - pose[LIE] * LIE_TURN + w.lean);
  if (w.horseHands !== false) reinsInHands(a, w.act);
}
// The reins' ends go where the rider's fists are (between the two, a little below the wrists), as the figure was placed last frame.
const FIST = 0.06, // metres below the wrist that the reins pass through the fist
  _hand = new THREE.Vector3(),
  _other = new THREE.Vector3();
function reinsInHands(a, act) {
  const B = a.mount.H.rig.bones,
    ends = B[BONE.crest];
  ends.userData.rest ??= ends.position.clone();
  if (!a.handL || !a.handR) return;
  _hand.setFromMatrixPosition(a.handL.matrixWorld);
  _other.setFromMatrixPosition(a.handR.matrixWorld);
  // A rider raising a drink gathers the reins in the free hand.
  if (act && a.act?.A === FIGURE_ACTS.drink) _hand.lerp(_other, 0.5 * (1 - act[HAS_RIGHT]));
  else _hand.add(_other).multiplyScalar(0.5);
  _hand.y -= FIST;
  ends.position.copy(B[BONE.chest].worldToLocal(_hand));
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
 * @returns {object} rideMount(a, w, dt, t): the frame's step for a rider (and a horse a
 *   rider fell from or got down from); setAfoot(a, afoot): a rider on foot for a scene (true: the horse not drawn; 'beside':
 *   the horse stands at the rider's off side, to be mounted), or back in the saddle (false). actions holds the scene cue hooks.
 */
function createFigureMount({ ground = FLAT, hoofbeat = SILENT, reachArm = SILENT, hands } = {}) {
  const actions = createMountActions({ ground, standHorse, reachArm, hands });
  function hoofSound(horse, x, y, z, speed) {
    if (speed <= RIDER_STILL) return;
    const rig = horse.H.rig,
      beat = Math.floor(rig.ph * HOOF_BEATS);
    if (beat === rig.beat) return;
    rig.beat = beat;
    hoofbeat(x, y, z, speed);
  }
  function rideMount(a, w, dt, t) {
    const body = actions.isCarriedBody(a);
    if (!body) keepSaddle(a);
    w.horseHands = !body;
    const detached = a.loose || a.beside;
    if (detached) {
      const action = actions.actionOf(a, detached),
        moving = action && action.kind !== 'idle',
        pace = moving ? action.speed : 0;
      w.horseHands = !moving;
      horsePose(detached.H, dt, t, pace, null, moving && !(action.kind === 'founder' && action.time > 0.72) ? ground : null, action);
      if (moving) hoofSound(detached, detached.x, detached.H.mesh.position.y, detached.z, pace);
    }
    if (!a.mount) return;
    const Q = a.mount.H.rig,
      action = actions.actionOf(a, a.mount);
    w.bob = horsePose(a.mount.H, dt, t, a.speed, a, ground, action);
    if (action?.kind === 'rear') w.lean += Q.pitch * 0.48;
    // Rider cues rein turns slightly through the shoulders whether wheeling in place or riding at speed.
    const turnLead = Number.isNaN(a.turn) ? 0 : cycleDelta(a.yaw, a.turn, TAU);
    w.twist += clamp(turnLead * 0.16 + Q.yawRate * 0.085, -0.18, 0.18);
    if (a.speed <= RIDER_STILL) return;
    hoofSound(a.mount, a.x, a.y, a.z, a.speed);
    w.lean += riderLean(Q.ph, Q.pitch, a.speed);
  }
  // Puts a rider on foot for a scene, or back in the saddle: on foot the horse is not drawn and the figure stands as anyone
  // does, unless `afoot` is 'beside': the horse then stands at the rider's off side, to be mounted (a scene's 'mount' step).
  const BESIDE = [0.62, -0.12]; // metres from a rider on foot to the middle of the horse that stands beside them: across, and forward
  function setAfoot(a, afoot) {
    actions.reset(a);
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
        mesh = horse.H.mesh,
        cy = Math.cos(a.yaw),
        sy = Math.sin(a.yaw);
      standHorse(a, horse);
      horse.x = a.x + BESIDE[0] * cy + BESIDE[1] * sy;
      horse.z = a.z - BESIDE[0] * sy + BESIDE[1] * cy;
      horse.yaw = a.yaw;
      mesh.position.set(horse.x, ground(horse.x, horse.z), horse.z);
      mesh.rotation.set(0, horse.yaw, 0);
      mesh.updateMatrixWorld(true);
      a.beside = horse;
    }
    const ends = a.steed.H.rig.bones[BONE.crest];
    if (afoot && ends.userData.rest) ends.position.copy(ends.userData.rest); // the reins back over the withers
  }

  return { rideMount, setAfoot, actions };
}

export { carryHorse, createFigureMount, horseUnderRider, riderLean, standHorse };
