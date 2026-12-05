/**
 * Brings a ridden horse down onto its side after its rider is pulled from the saddle, folding its
 * legs and rolling its barrel cleanly onto the ground using the quadruped stillness constants.
 * @module
 */

import * as THREE from 'three';
import { clamp, lerp } from '../math/scalar.js';
import { HALF_BARREL, LIE_ROLL, SPINE_UP } from './animal-horse-still.js';

const LAG = 0.3, // seconds between the rider going down and the horse collapsing
  FALL = 0.75, // seconds the horse takes to roll onto its side
  _roll = new THREE.Quaternion(),
  _off = new THREE.Vector3(),
  ALONG = new THREE.Vector3(0, 0, 1);

/**
 * Marks a rider's mount to fold and roll onto its side once detached from the rider.
 * @param {object} fightState Actor fight state receiving the `fell` record.
 * @param {{ H: { mesh: THREE.Object3D, down: number } }} mount Rider mount handle.
 * @param {number} side Roll direction (`1` or `-1`).
 */
export function fellMount(fightState, mount, side) {
  fightState.fell = { H: mount.H, side, t: 0, base: null, at: null };
}

/**
 * Advances a felled mount's roll onto its side each frame once detached from `actor.group`.
 * @param {object} actor Fallen rider record.
 * @param {object} fightState Rider's fight state containing `fell`.
 * @param {number} dt Frame step in seconds.
 */
export function updateFallenMount(actor, fightState, dt) {
  const F = fightState.fell,
    horse = F.H.mesh;
  if (horse.parent === actor.group) return;
  if (!F.base) {
    F.base = horse.quaternion.clone();
    F.at = horse.position.clone();
    F.H.down = 1;
  }
  F.t += dt;
  const k = clamp((F.t - LAG) / FALL, 0, 1),
    fall = k * k,
    roll = fall * LIE_ROLL * F.side,
    spine = lerp(SPINE_UP, HALF_BARREL, fall);
  horse.quaternion.copy(F.base).multiply(_roll.setFromAxisAngle(ALONG, roll));
  _off
    .set(SPINE_UP * Math.sin(roll), spine - SPINE_UP * Math.cos(roll), 0)
    .applyQuaternion(F.base)
    .multiplyScalar(horse.scale.x);
  horse.position.copy(F.at).add(_off);
}

/**
 * Restores a felled mount back to standing when a scene ends or restarts.
 * @param {object} fightState Rider's fight state containing `fell`.
 */
export function raiseFallenMount(fightState) {
  if (!fightState.fell) return;
  fightState.fell.H.down = 0;
  fightState.fell = null;
}
