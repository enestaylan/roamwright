/**
 * Props that carry others (a deck, a cart bed): each is advanced along its timed move ahead of its passengers, before the
 * actors' hands are posed and the ordinary props follow them.
 *
 * @level world
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';

/**
 * Moves a prop along its timed translation, eased, with its scale.
 * @param {object} prop The prop's record (its `obj` and `tw`).
 * @param {{x0: number, y0: number, z0: number, x: number, y: number, z: number, s0: number, s: number}} move The translation.
 * @param {number} share How far through the move, 0 to 1.
 */
export function advanceTranslation(prop, move, share) {
  const e = share * share * (3 - 2 * share);
  prop.obj.position.set(lerp(move.x0, move.x, e), lerp(move.y0, move.y, e), lerp(move.z0, move.z, e));
  prop.obj.scale.setScalar(lerp(move.s0, move.s, e));
  if (share >= 1) prop.tw = null;
}

/**
 * The carrier props of a scene's prop registry.
 * @param {(name: string) => object} propOf The registry's record of a prop by name.
 * @param {(object: object | null) => void} [onCarrier] Told of the object that carries, once it is there, and of null when none does.
 * @returns {{carrierPosition: (name: string) => import('three').Vector3, advanceCarriers: (dt: number) => void, clearCarriers: () => void}}
 * `carrierPosition` registers a carrier and returns its live position; `advanceCarriers` moves every carrier on.
 */
export function createPropCarriers(propOf, onCarrier = () => {}) {
  const carriers = [];
  let told = null;
  const tell = object => {
    if (object !== told) onCarrier((told = object));
  };
  return {
    carrierPosition(name) {
      const prop = propOf(name);
      if (!prop.carrier) {
        prop.carrier = true;
        carriers.push(prop);
      }
      return prop.obj.position;
    },
    advanceCarriers(dt) {
      if (carriers.length) tell(carriers[0].obj);
      for (let i = 0; i < carriers.length; i++) {
        const carrier = carriers[i],
          move = carrier.tw;
        if (carrier.warming || !carrier.obj.visible || carrier.contact || !move || move.end || move.catchBy) continue;
        move.t += dt;
        advanceTranslation(carrier, move, Math.min(1, move.t / move.dur));
      }
    },
    clearCarriers() {
      for (let i = 0; i < carriers.length; i++) carriers[i].carrier = false;
      carriers.length = 0;
      tell(null);
    },
  };
}
