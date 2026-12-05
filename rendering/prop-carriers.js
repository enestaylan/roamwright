/**
 * Props that carry others (a deck, a cart bed): each is advanced along its timed move ahead of its passengers, before the
 * actors' hands are posed and the ordinary props follow them.
 * @module
 */

import { lerp } from '../math/scalar.js';

/**
 * Moves a prop along its timed translation, eased, with its scale.
 * @param {object} p The prop's record (its `obj` and `tw`).
 * @param {{x0: number, y0: number, z0: number, x: number, y: number, z: number, s0: number, s: number}} w The translation.
 * @param {number} share How far through the move, 0 to 1.
 */
export function advanceTranslation(p, w, share) {
  const e = share * share * (3 - 2 * share);
  p.obj.position.set(lerp(w.x0, w.x, e), lerp(w.y0, w.y, e), lerp(w.z0, w.z, e));
  p.obj.scale.setScalar(lerp(w.s0, w.s, e));
  if (share >= 1) p.tw = null;
}

/**
 * The carrier props of a scene's prop registry.
 * @param {(name: string) => object} propOf The registry's record of a prop by name.
 * @returns {{carrierPosition: (name: string) => import('three').Vector3, advanceCarriers: (dt: number) => void, clearCarriers: () => void}}
 * `carrierPosition` registers a carrier and returns its live position; `advanceCarriers` moves every carrier on.
 */
export function createPropCarriers(propOf) {
  const carriers = [];
  return {
    carrierPosition(name) {
      const p = propOf(name);
      if (!p.carrier) {
        p.carrier = true;
        carriers.push(p);
      }
      return p.obj.position;
    },
    advanceCarriers(dt) {
      for (let i = 0; i < carriers.length; i++) {
        const p = carriers[i],
          w = p.tw;
        if (p.warming || !p.obj.visible || p.contact || !w || w.end || w.catchBy) continue;
        w.t += dt;
        advanceTranslation(p, w, Math.min(1, w.t / w.dur));
      }
    },
    clearCarriers() {
      for (let i = 0; i < carriers.length; i++) carriers[i].carrier = false;
      carriers.length = 0;
    },
  };
}
