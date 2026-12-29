/**
 * What lamps outside a house throw on the ground by night: those over a terrace, along a path, in a canopy, from the `things` of its `around` that are told `lights: true`, for
 * `lightStreets`. Worker-safe.
 *
 * ```js
 * import { aroundGlows } from 'roamwright/geometry/premises/around-glows.js';
 *
 * const house = { at: [40, 12], turn: 0.3, around: { things: [{ thing: 'doorCanopy', wide: 4, lamps: 2, lights: true, places: [[6, 0, Math.PI]] }] } };
 * lightStreets(uniforms, { items: streetLamps, more: [house].flatMap(plan => aroundGlows(plan)) });
 * ```
 *
 * @level whole
 * @need the light under the lamps of a terrace by night
 * @module
 */
import { kindOf } from '../../runtime/kinds/kinds.js';
import { roomOf } from '../props/spread.js';
import { THINGS } from '../props/thing-kinds.js';

const POOL = { reach: 9, height: 2.4, bare: 0.75, canopy: 0.6 }; // metres, and how bright under a lamp of strength one and under a canopy

/**
 * @param {{ at?: number[], turn?: number, around?: { things?: object[] } }} plan
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own kinds of things.
 * @returns {import('../../math/light/lamp-texels.js').Glow[]} In the world: one for each lamp, those in a canopy too.
 */
export function aroundGlows({ at: [x0, z0] = [0, 0], turn = 0, around }, list) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return (around?.things ?? []).flatMap(({ thing, places = [], lights = false, ...told }) => {
    if (!lights) return [];
    const kind = kindOf('thing', thing, { builtIn: THINGS, list }),
      { lamps = 0, light = kind.flame?.light ?? 0 } = { ...kind.usual, ...told };
    if (!(lamps > 0) && !(light > 0)) return [];
    const before = lamps > 0 ? roomOf(kind, told).deep / 2 : 0,
      strength = lamps > 0 ? POOL.canopy : POOL.bare * Math.min(1.2, light),
      along = lamps > 0 ? Array.from({ length: lamps }, (_, i) => ((i + 0.5) / lamps - 0.5) * roomOf(kind, told).wide) : [0];
    return places.flatMap(place => {
      const [px, pz, yaw = 0] = Array.isArray(place) ? place : [place.x, place.z, place.yaw],
        [ahead, aside] = [Math.sin(yaw), Math.cos(yaw)];
      return along.map(off => {
        const [x, z] = [px + ahead * before + aside * off, pz + aside * before - ahead * off];
        return { x: x0 + x * cos + z * sin, z: z0 - x * sin + z * cos, reach: POOL.reach, height: POOL.height, strength };
      });
    });
  });
}
