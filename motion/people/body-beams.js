/**
 * The bodies a falling one may meet, as round beams: the barrel and the neck of a horse, standing or lying, and the trunk and the thighs of
 * people who lie on the ground. A body slides off a horse's side and comes to rest on whoever lies there, and in nobody
 * (motion/people/body-fall.js presses it out of them).
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { BEAMS_MOST, BEAM_NUMBERS } from './beam-numbers.js';
import { BONE } from '../animals/quadruped-rig.js';

const NEAR = 2.6, // metres from the middle of a falling body within which another body can touch it
  // of a horse, in lengths of its legs: how far under the line of its back its barrel's middle is, half as long as the barrel, as thick
  BARREL = { under: 0.2, half: 0.42, round: 0.2 },
  NECK = 0.08,
  TRUNK = 0.13, // metres at full size: half as thick as somebody lying,
  THIGH = 0.075, // and a thigh
  ON_ITS_SIDE = 0.7; // how far a horse's back is turned from upright, from which it lies
const LAID = new Set(['lie', 'prone', 'dead']);
const _a = new THREE.Vector3(),
  _b = new THREE.Vector3();

/** Whether somebody lies on the ground, and is not still on the way there. */
const lies = a => LAID.has(a.pose) && !a.mount && !a.link && !!a.chest && (!a.falls || a.falls.down > 0);

function put(out, count, radius, bears) {
  if (count >= BEAMS_MOST) return count;
  const at = count * BEAM_NUMBERS;
  _a.toArray(out, at);
  _b.toArray(out, at + 3);
  out[at + 6] = radius;
  out[at + 7] = bears;
  return count + 1;
}

function horse(out, count, horse) {
  const bones = horse.rig?.bones,
    back = bones?.[BONE.root];
  if (!back || !horse.mesh.visible || !bones[BONE.neck] || !bones[BONE.head]) return count;
  const at = back.matrixWorld,
    size = at.getMaxScaleOnAxis(),
    leg = horse.rig.leg,
    bears = Math.abs(at.elements[5]) / size < ON_ITS_SIDE ? 1 : 0;
  _a.set(0, -BARREL.under * leg, BARREL.half * leg).applyMatrix4(at);
  _b.set(0, -BARREL.under * leg, -BARREL.half * leg).applyMatrix4(at);
  count = put(out, count, BARREL.round * leg * size, bears);
  _a.setFromMatrixPosition(bones[BONE.neck].matrixWorld);
  _b.setFromMatrixPosition(bones[BONE.head].matrixWorld);
  return put(out, count, NECK * leg * size, bears);
}

function person(out, count, a) {
  const size = a.group.scale.y;
  _a.setFromMatrixPosition(a.head.matrixWorld);
  _b.setFromMatrixPosition(a.chest.matrixWorld);
  count = put(out, count, TRUNK * size, 1);
  for (const [thigh, shin] of [
    [a.legL, a.shinL],
    [a.legR, a.shinR],
  ]) {
    if (!thigh || !shin) continue;
    _a.setFromMatrixPosition(thigh.matrixWorld);
    _b.setFromMatrixPosition(shin.matrixWorld);
    count = put(out, count, THIGH * size, 1);
  }
  return count;
}

/**
 * Gathers the beams near a falling body, as the bodies were last drawn.
 * @param {Float64Array} out Written: {@link BEAM_NUMBERS} to a beam, room for {@link BEAMS_MOST}.
 * @param {object} a The figure that falls: its own horse counts, it itself does not.
 * @param {object[]} others The people who may lie, sit or stand there, with their horses.
 * @param {ArrayLike<number>} middle The falling body's middle: x, y, z in metres.
 * @returns {number} How many there are.
 */
export function gatherBeams(out, a, others, middle) {
  let count = 0;
  for (let n = 0; n < others.length; n++) {
    const other = others[n];
    if (!other.active || other.space !== a.space) continue;
    if (other !== a && Math.abs(other.x - middle[0]) < NEAR && Math.abs(other.z - middle[2]) < NEAR && lies(other))
      count = person(out, count, other);
    const ridden = other.mount ?? other.loose ?? other.beside;
    if (!ridden?.H?.mesh) continue;
    _a.setFromMatrixPosition(ridden.H.mesh.matrixWorld);
    if (Math.abs(_a.x - middle[0]) < NEAR && Math.abs(_a.z - middle[2]) < NEAR) count = horse(out, count, ridden.H);
  }
  return count;
}
