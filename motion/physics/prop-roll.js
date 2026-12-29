/**
 * Rolls a barrel or a wheel along the ground, turning as far as it goes.
 *
 * ```js
 * const barrel = new THREE.Object3D();
 * const roll = createPropRoll(barrel, { x: 4, z: 0, radius: 0.35, seconds: 3, groundAt });
 * ```
 *
 * @level matter
 * @need a barrel that rolls down to where I want it
 * @module
 */

import { Vector3, Quaternion } from 'three';
import { GRAVITY } from './free-fall.js';

/**
 * Releases a rounded prop, then rolls it to a scripted stop along the sampled surface.
 * The prop's centre is its origin. Radius and destination are in world metres and
 * roll time is measured from the first impact, in seconds.
 * @param {import('three').Object3D} object
 * @param {{ x: number, z: number, radius: number, seconds: number, groundAt: (x: number, z: number) => number }} options
 * @returns {(dt: number) => boolean} Advances the roll and returns whether it has settled.
 */
export function createPropRoll(object, { x, z, radius, seconds, groundAt }) {
  const start = object.position.clone(),
    initial = object.quaternion.clone(),
    dx = x - start.x,
    dz = z - start.z,
    distance = Math.hypot(dx, dz),
    axis = distance ? new Vector3(dz / distance, 0, -dx / distance) : new Vector3(1, 0, 0),
    turn = new Quaternion(),
    fall = Math.sqrt((2 * Math.max(0, start.y - groundAt(start.x, start.z) - radius)) / GRAVITY),
    rollTime = Math.max(0.05, seconds),
    // Match the speed where the fall gives way to friction on the ground.
    flightShare = fall / (fall + rollTime * 0.5);
  let time = 0;
  return dt => {
    time += dt;
    const onGround = time >= fall,
      phase = Math.min(1, Math.max(0, (time - fall) / rollTime)),
      travelled = onGround ? flightShare + (1 - flightShare) * phase * (2 - phase) : (flightShare * time) / fall,
      px = start.x + dx * travelled,
      pz = start.z + dz * travelled,
      floor = groundAt(px, pz) + radius,
      height = onGround ? floor : Math.max(floor, start.y - 0.5 * GRAVITY * time * time),
      angle = (distance * travelled) / radius;
    object.position.set(px, height, pz);
    object.quaternion.copy(turn.setFromAxisAngle(axis, angle)).multiply(initial);
    return phase === 1;
  };
}
