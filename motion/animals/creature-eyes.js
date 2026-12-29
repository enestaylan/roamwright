/**
 * What the eyes of a beast do on their bones (geometry/animals/creature-eye.js draws them, geometry/animals/beast-face.js says where they turn): they go from one thing to
 * the next in quick jumps and rest between, ahead of the head; and the lids blink, now and then slowly, as a cat at its ease does. The eyes at the sides
 * of a hoofed beast's head also turn about the way they look, so that the bar of the pupil stays level as the head goes down to the grass. All of it is
 * a function of the time and the beast's own seed, so a pose asked for twice is the same.
 *
 * ```js
 * const shut = blinkAt(seconds, 0.4, 0.5); // 0 open to 1 shut
 * ```
 *
 * @level part
 * @need a beast that blinks and looks from one thing to the next
 * @module
 */
import * as THREE from 'three';
import { hashNumber } from '../../math/numbers/random.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { BONE } from './quadruped-rig.js';

const GLANCE = 1.7, // seconds an eye rests on a thing,
  JUMP = 0.07, // and takes to go to the next
  ASIDE = 0.2, // how far to a side it goes, radians, and
  RISE = 0.08, // how far up or down
  MOST = 0.34, // an eyeball turns no further in its socket
  BEAT = 3.6, // there is at most one blink in so many seconds,
  OFTEN = 0.62, // in this share of them,
  SLOWLY = 0.35, // and this share of those are slow
  QUICK_BLINK = 0.26, // seconds, shut and open
  SLOW_BLINK = 1.5,
  LEVELS = 0.75, // how far an eye turns about the way it looks, radians
  UPWARD = new THREE.Vector3(0, 1, 0),
  _axis = new THREE.Vector3(),
  _look = new THREE.Vector3(),
  _turn = new THREE.Quaternion();

// Where the eye goes in one rest, -1 to 1.
const glance = (n, seed) => 2 * hashNumber(n * 12.9 + seed * 311) - 1;

/**
 * How far the lids are shut by blinking.
 *
 * @param {number} t Seconds.
 * @param {number} seed The beast's own, 0 to 1.
 * @param {number} ease 0 for a beast on its guard, which blinks quickly, to 1 for one at its ease.
 * @returns {number} 0 open, 1 shut.
 */
function blinkAt(t, seed, ease) {
  const at = t / BEAT + seed * 17,
    n = Math.floor(at),
    will = hashNumber(n * 4.11 + seed * 97 + 3),
    slow = hashNumber(n * 6.85 + seed * 97 + 5),
    when = hashNumber(n * 9.59 + seed * 97 + 7);
  if (will > OFTEN) return 0;
  const long = slow < SLOWLY * ease ? SLOW_BLINK : QUICK_BLINK,
    s = ((at - n) * BEAT - when * (BEAT - long)) / long;
  return s <= 0 || s >= 1 ? 0 : sstep(0, 0.35, s) * sstep(1, 0.5, s);
}

// Turns an eye at the side of a head: `yaw` ahead or back, `pitch` down, and level again under a head bowed so far.
function turnAside(eye, look, yaw, pitch, bowed) {
  _look.fromArray(look);
  eye.quaternion
    .setFromAxisAngle(UPWARD, yaw)
    .multiply(_turn.setFromAxisAngle(_axis.crossVectors(_look, UPWARD).normalize(), -pitch))
    .multiply(_turn.setFromAxisAngle(_look, clamp(-bowed * look[0], -LEVELS, LEVELS)));
}

/**
 * Sets the bones of the eyes and the upper lids for a moment.
 *
 * @param {{ bones: THREE.Bone[], lids?: { axis: number[], shut: number, look?: number[] }[] }} rig The beast's, its lids as `hangEyes`
 *   (geometry/animals/creature-eye.js) gives them; one that has none is left as it is.
 * @param {object} options
 * @param {number} options.t Seconds.
 * @param {number} options.seed The beast's own, 0 to 1.
 * @param {number} [options.ahead] How much further to the side than its head the eyes look, radians: to what it watches.
 * @param {number} [options.ease] 0 on its guard to 1 at its ease.
 * @param {number} [options.doze] How far its lids hang, 0 to 1, whether it blinks or not.
 * @param {boolean} [options.still] Whether nothing moves in it any more.
 * @param {number} [options.bowed] How far its nose is lower than at rest, radians: eyes at the sides of a head stay level under it.
 */
function setEyes(rig, { t, seed, ahead = 0, ease = 0, doze = 0, still = false, bowed = 0 }) {
  if (!rig.lids) return;
  const at = t / GLANCE + seed * 23,
    n = Math.floor(at),
    s = sstep(0, 1, ((at - n) * GLANCE) / JUMP),
    roam = still ? 0 : 1 - Math.min(1, Math.abs(ahead) * 4),
    yaw = clamp(ahead + roam * ASIDE * lerp(glance(n - 1, seed), glance(n, seed), s), -MOST, MOST),
    pitch = still ? 0 : RISE * lerp(glance(n - 1, seed + 0.31), glance(n, seed + 0.31), s),
    shut = still ? doze : Math.max(doze, blinkAt(t, seed, ease));
  for (let i = 0; i < 2; i++) {
    const { axis, shut: far, look } = rig.lids[i];
    if (look) turnAside(rig.bones[BONE.eyeL + i], look, yaw, pitch, bowed);
    else rig.bones[BONE.eyeL + i].rotation.set(pitch, yaw, 0);
    rig.bones[BONE.lidL + i].quaternion.setFromAxisAngle(_axis.fromArray(axis), far * shut);
  }
}

/**
 * Puts the upper lids where they are told, whatever the moment.
 *
 * @param {object} rig The beast's, as for `setEyes`.
 * @param {number} shut 0 open, 1 shut.
 */
function setLids(rig, shut) {
  if (!rig.lids) return;
  for (let i = 0; i < 2; i++) {
    const { axis, shut: far } = rig.lids[i];
    rig.bones[BONE.lidL + i].quaternion.setFromAxisAngle(_axis.fromArray(axis), far * shut);
  }
}

export { blinkAt, setEyes, setLids };
