/**
 * Fire that runs along a held blade: a sorcerous sword alight in a fighter's hand, its burst kind thrown out at points along
 * the blade every frame for as long as it burns, so the flames go wherever the blade swings. Allocates nothing while it runs.
 *
 * ```js
 * const sparks = [];
 * const blades = createBladeBurn({ burst: (kind, x, y, z, count) => sparks.push({ kind, x, y, z, count }), lengthOf: () => 1 }); // a page's own bursts, and how long each blade is
 * blades.start(actor, 'darkFire', 2, { rate: 30 }); // for two seconds
 * blades.update(dt); // each frame
 * ```
 *
 * @level part
 * @need a sword that burns in a fighter's hand
 * @module
 */

import * as THREE from 'three';

const ALONG = 0.22, // the share of the blade nearest the fist that does not burn: the guard and the ricasso
  EASE = 0.4, // seconds a dark fire takes to blacken the blade, and to let it go
  DARK_TINTS = { darkFire: [0.05, 0.05, 0.06] }, // the colour of what a dark fire's blade is (the surface's own shade multiplied by it)
  _at = new THREE.Vector3();

/**
 * Creates the blades that burn in a scene.
 * @param {object} options
 * @param {(kind: string, x: number, y: number, z: number, n: number, size: number, speed: number) => void} options.burst Throws
 *   `n` particles of a burst kind at a point (a particle system's bursts, such as `createParticleBursts`' `burst`).
 * @param {(actor: object) => number} options.lengthOf Metres from the fist to the point of what the actor holds.
 * @param {() => number} [options.random=Math.random]
 * @param {number} [options.capacity=4] Blades that can burn at once; a fifth takes the place of the one nearest its end.
 * @param {Record<string, number[]>} [options.tints] The colour (r, g, b: what the item's surface is multiplied by) a held item
 *   takes while a burst kind burns on it, by kind (the default has `darkFire`: a blade in black fire reads black and not as grey
 *   steel between the flames). It rides on the actor's `burn` (Vector4: the colour and how much of it, 0 to 1), which the
 *   figure's material draws on what the actor holds, and eases in as the fire takes and out as it dies.
 * @returns {{ start: Function, stop: (actor: object) => void, update: (dt: number) => void, clear: () => void, burning: object[] }}
 */
export function createBladeBurn({ burst, lengthOf, random = Math.random, capacity = 4, tints = DARK_TINTS }) {
  const burning = [];
  const fading = new Set(); // actors whose tint is easing out
  for (let i = 0; i < capacity; i++) burning.push({ actor: null, kind: '', left: 0, rate: 0, size: 0, speed: 0, due: 0, tint: null });

  // lets an actor's item go: the tint eases out on the actor, then is dropped from `fading`
  function release(actor) {
    if (actor.burn?.w > 0) fading.add(actor);
  }

  /**
   * Sets an actor's held blade burning (the right hand's item, else the right fist itself).
   * @param {object} actor An actor with `itemR` or `handR`, its blade running out of the fist along that bone's +z.
   * @param {string} kind The burst kind its flames are, such as `darkFire` or `fire`.
   * @param {number} seconds How long it burns.
   * @param {{ rate?: number, size?: number, speed?: number, tint?: number[] }} [options] Bursts a second (default 36), each `size`
   *   metres across (default 0.18) licking up at `speed` metres a second (default 0.45); `tint` is the colour the held item takes
   *   (default: the kind's in `tints`, none if it has none).
   * @returns {boolean} False when the actor has nothing in the hand to burn.
   */
  function start(actor, kind, seconds, { rate = 36, size = 0.18, speed = 0.45, tint = tints[kind] ?? null } = {}) {
    if (!actor || !(actor.itemR || actor.handR)) return false;
    let slot = burning.find(b => b.actor === actor) ?? burning.find(b => !b.actor);
    if (!slot) slot = burning.reduce((a, b) => (b.left < a.left ? b : a));
    if (slot.actor && slot.actor !== actor) release(slot.actor);
    Object.assign(slot, { actor, kind, left: seconds, rate, size, speed, due: 0, tint });
    fading.delete(actor);
    return true;
  }

  /** Puts out an actor's blade. @param {object} actor */
  function stop(actor) {
    for (const b of burning)
      if (b.actor === actor) {
        b.actor = null;
        release(actor);
      }
  }

  // eases an actor's tint toward `to` (a burning blade's colour at full strength, or none); false once it is gone
  function ease(actor, tint, to, dt) {
    const burn = actor.burn;
    if (!burn) return false;
    if (tint && to > 0) burn.set(tint[0], tint[1], tint[2], burn.w);
    burn.w = to > burn.w ? Math.min(to, burn.w + dt / EASE) : Math.max(to, burn.w - dt / EASE);
    return burn.w > 0;
  }

  /** Burns each lit blade for `dt` seconds. @param {number} dt */
  function update(dt) {
    for (const a of fading) if (!ease(a, null, 0, dt)) fading.delete(a);
    for (const burn of burning) {
      const a = burn.actor;
      if (!a) continue;
      burn.left -= dt;
      if (burn.left <= 0 || a.active === false) {
        burn.actor = null;
        release(a);
        continue;
      }
      if (burn.tint) ease(a, burn.tint, 1, dt);
      if (a.group && !a.group.visible) continue;
      const blade = a.itemR || a.handR,
        length = lengthOf(a);
      burn.due += burn.rate * dt;
      if (burn.due < 1) continue;
      blade.updateWorldMatrix(true, false);
      for (; burn.due >= 1; burn.due--) {
        _at.set(0, 0, length * (ALONG + (1 - ALONG) * random()));
        blade.localToWorld(_at);
        burst(burn.kind, _at.x, _at.y, _at.z, 1, burn.size, burn.speed);
      }
    }
  }

  /** Puts out every blade (a scene's end). */
  function clear() {
    for (const b of burning) {
      if (b.actor?.burn) b.actor.burn.w = 0;
      b.actor = null;
    }
    for (const a of fading) a.burn.w = 0;
    fading.clear();
  }

  return { start, stop, update, clear, burning };
}
