/**
 * Fire that runs along a held blade: a sorcerous sword alight in a fighter's hand, its burst kind thrown out at points along
 * the blade every frame for as long as it burns, so the flames go wherever the blade swings. Allocates nothing while it runs.
 * @module
 */

import * as THREE from 'three';

const ALONG = 0.22, // the share of the blade nearest the fist that does not burn: the guard and the ricasso
  _at = new THREE.Vector3();

/**
 * Creates the blades that burn in a scene.
 * @param {object} options
 * @param {(kind: string, x: number, y: number, z: number, n: number, size: number, speed: number) => void} options.burst Throws
 *   `n` particles of a burst kind at a point (a particle system's bursts, such as `createParticleBursts`' `burst`).
 * @param {(actor: object) => number} options.lengthOf Metres from the fist to the point of what the actor holds.
 * @param {() => number} [options.random=Math.random]
 * @param {number} [options.capacity=4] Blades that can burn at once; a fifth takes the place of the one nearest its end.
 * @returns {{ start: Function, stop: (actor: object) => void, update: (dt: number) => void, clear: () => void, burning: object[] }}
 */
export function createBladeBurn({ burst, lengthOf, random = Math.random, capacity = 4 }) {
  const burning = [];
  for (let i = 0; i < capacity; i++) burning.push({ actor: null, kind: '', left: 0, rate: 0, size: 0, speed: 0, due: 0 });

  /**
   * Sets an actor's held blade burning (the right hand's item, else the right fist itself).
   * @param {object} actor An actor with `itemR` or `handR`, its blade running out of the fist along that bone's +z.
   * @param {string} kind The burst kind its flames are, such as `darkFire` or `fire`.
   * @param {number} seconds How long it burns.
   * @param {{ rate?: number, size?: number, speed?: number }} [options] Bursts a second (default 36), each `size` metres across
   *   (default 0.18) licking up at `speed` metres a second (default 0.45).
   * @returns {boolean} False when the actor has nothing in the hand to burn.
   */
  function start(actor, kind, seconds, { rate = 36, size = 0.18, speed = 0.45 } = {}) {
    if (!actor || !(actor.itemR || actor.handR)) return false;
    let slot = burning.find(b => b.actor === actor) ?? burning.find(b => !b.actor);
    if (!slot) slot = burning.reduce((a, b) => (b.left < a.left ? b : a));
    Object.assign(slot, { actor, kind, left: seconds, rate, size, speed, due: 0 });
    return true;
  }

  /** Puts out an actor's blade. @param {object} actor */
  function stop(actor) {
    for (const b of burning) if (b.actor === actor) b.actor = null;
  }

  /** Burns each lit blade for `dt` seconds. @param {number} dt */
  function update(dt) {
    for (const b of burning) {
      const a = b.actor;
      if (!a) continue;
      b.left -= dt;
      if (b.left <= 0 || a.active === false) {
        b.actor = null;
        continue;
      }
      if (a.group && !a.group.visible) continue;
      const blade = a.itemR || a.handR,
        length = lengthOf(a);
      b.due += b.rate * dt;
      if (b.due < 1) continue;
      blade.updateWorldMatrix(true, false);
      for (; b.due >= 1; b.due--) {
        _at.set(0, 0, length * (ALONG + (1 - ALONG) * random()));
        blade.localToWorld(_at);
        burst(b.kind, _at.x, _at.y, _at.z, 1, b.size, b.speed);
      }
    }
  }

  /** Puts out every blade (a scene's end). */
  function clear() {
    for (const b of burning) b.actor = null;
  }

  return { start, stop, update, clear, burning };
}
