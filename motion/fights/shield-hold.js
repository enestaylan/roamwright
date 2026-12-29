/**
 * How a strapped-on shield sits in the hand, at the side and in the fight (rendering/people/figure-shield.js makes it).
 *
 * ```js
 * const bearer = { shield: new THREE.Object3D() };
 * shieldHeld(bearer, 0.5); // halfway up
 * ```
 *
 * @level part
 * @need a shield carried at the side that comes up in a fight
 * @module
 */

import * as THREE from 'three';
import { lerp } from '../../math/numbers/scalar.js';

// How the shield sits in the hand: hanging at the side, its face turned out (the hand's -x); and in the fight, its face out along
// the forearm (the hand's -y), the fist in the boss. Positions in metres from the wrist.
const AT_REST = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)),
  IN_GUARD = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0)),
  REST_AT = [-0.05, -0.06, 0],
  GUARD_AT = [0, -0.08, 0];
/**
 * Turns an actor's shield between the side and the guard.
 * @param {{shield: THREE.Object3D}} a - The actor (createShields, strapShield).
 * @param {number} k - 0 at rest, 1 fighting.
 */
export function shieldHeld(a, k) {
  const m = a.shield;
  m.quaternion.slerpQuaternions(AT_REST, IN_GUARD, k);
  m.position.set(lerp(REST_AT[0], GUARD_AT[0], k), lerp(REST_AT[1], GUARD_AT[1], k), 0);
}
