/**
 * Pose and release for a jaw coupling between two bodies. Both contact points are read after the bodies take their poses.
 *
 * ```js
 * import { Group } from 'three';
 * import { placeJawHold, startJawHold } from 'roamwright/motion/bodies/jaw-hold.js';
 *
 * const host = { yaw: 0, carrySocket: new Group() };
 * const subject = { yaw: 0, group: new Group(), carryPoint: new Group() };
 * subject.group.add(subject.carryPoint);
 * const link = { subject, host, elapsed: 0 };
 * startJawHold(link, 0);
 * placeJawHold(link, 1 / 60);
 * ```
 *
 * @level part
 * @need two posed bodies joined by a jaw coupling
 * @module
 */
import * as THREE from 'three';
import { sstep } from '../../math/numbers/scalar.js';

/**
 * Prepare a jaw coupling.
 *
 * @param {object} link The cast link between the held subject and its carrier.
 * @param {number} duration Seconds to take hold. Zero begins already attached.
 */
export function startJawHold(link, duration) {
  const { subject, host } = link;
  link.duration = Math.max(0, duration);
  link.jaw = { yaw: subject.yaw - host.yaw, from: subject.group.position.clone(), last: null, velocity: new THREE.Vector3() };
  subject.move = subject.jawRelease = null;
}

const mouthAt = new THREE.Vector3(),
  gripAt = new THREE.Vector3();

/**
 * Align the held actor's `carryPoint` with the host's `carrySocket` in three dimensions after both have posed.
 *
 * @param {object} link The active jaw coupling.
 * @param {number} dt Seconds since the last pose.
 */
export function placeJawHold(link, dt) {
  const { subject, host, jaw, elapsed, duration } = link;
  if (!subject.carryPoint || !host.carrySocket) return;
  const { group } = subject,
    yaw = host.yaw + jaw.yaw,
    amount = elapsed < duration ? sstep(0, duration, elapsed) : 1;
  group.rotation.set(0, yaw, 0);
  host.carrySocket.getWorldPosition(mouthAt);
  subject.carryPoint.getWorldPosition(gripAt);
  // Remove the currently posed contact offset, so the point stays in the teeth even as the body hangs and sways.
  group.position.add(mouthAt.sub(gripAt));
  if (amount < 1) group.position.lerp(jaw.from, 1 - amount);
  group.updateWorldMatrix(true, true);
  if (!jaw.last) jaw.last = group.position.clone();
  if (dt > 0) jaw.velocity.subVectors(group.position, jaw.last).divideScalar(dt);
  jaw.last.copy(group.position);
  subject.x = subject.px = group.position.x;
  subject.z = subject.pz = group.position.z;
  subject.y = subject.fixY = group.position.y;
  subject.yaw = yaw;
  subject.turn = NaN;
}

/**
 * Leave a released actor at the last held transform, with its velocity available to the immediately following move.
 *
 * @param {object} link The jaw coupling being removed.
 */
export function releaseJawHold(link) {
  const { subject, jaw } = link;
  if (jaw.last) subject.jawRelease = jaw.velocity;
}

/**
 * Consume the last jaw velocity at the next move. Only an authored ride continues a release in the air.
 *
 * @param {object} actor The moving cast figure.
 * @param {boolean} ride Whether the move is an authored ride.
 * @returns {?THREE.Vector3} The carried velocity in metres per second, if any.
 */
export function takeJawRelease(actor, ride) {
  const velocity = actor.jawRelease;
  actor.jawRelease = null;
  return ride ? velocity : null;
}

/**
 * Continue from the held velocity and settle into the scene's authored landing.
 *
 * @param {object} actor The released cast figure.
 * @param {object} move The authored ride, including its inherited velocity.
 * @param {number} eased The ride's eased progress, from 0 to 1.
 * @param {number} progress The ride's elapsed fraction, from 0 to 1.
 * @param {(x: number, z: number) => number} ground Ground height in metres at a world point.
 */
export function rideFromJaw(actor, move, eased, progress, ground) {
  const inherited = move.fromJaw,
    carry = inherited ? progress * (1 - progress) ** 2 * (move.dur - move.wait) : 0;
  actor.x = move.x0 + (move.x1 - move.x0) * eased + (inherited ? inherited.x * carry : 0);
  actor.z = move.z0 + (move.z1 - move.z0) * eased + (inherited ? inherited.z * carry : 0);
  if (move.y1 != null) {
    const from = move.y0 ?? ground(move.x0, move.z0);
    actor.fixY = from + (move.y1 - from) * eased + (inherited ? inherited.y * carry : 0);
  }
}
