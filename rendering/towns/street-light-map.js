/**
 * The light over a town's streets by night, laid as a map on its ground that all its materials read (`cityUniforms`, city-material.js):
 * the pools of the street lamps, the short pools beneath the louvres of path lights, and what falls out of shop windows and from signs.
 *
 * ```js
 * const { fittings, houses } = planQuarter({ seed: 7 }),
 *   uniforms = cityUniforms();
 * lightStreets(uniforms, { items: fittings.items, houses }); // every material made with these reads it
 * ```
 *
 * @level place
 * @need the pools of street lamps, shop windows and signs on a town's ground by night
 * @module
 */

import { houseGlows } from '../../geometry/towns/city-shops.js';
import { ROAD_LAMPS, roadLampLights } from '../../geometry/towns/road-lamps.js';
import { lampLight } from '../../geometry/towns/street-fittings.js';
import { STOP_FORM } from '../../geometry/towns/street-stop.js';
import { glowTexels } from '../../math/light/lamp-texels.js';
import { lampMapTexture } from '../light/lamp-maps.js';

const SHADED = 0.6; // a street lamp throws its light down, so its pool is narrower than a bare lamp's of that height: a share of it
const SHELTER = { height: 2.3, reach: 9, strength: 0.6 }; // the light under the roof of a stop
const BOLLARD = { reach: 4, strength: 0.32 }; // louvres keep the beam near the path
const REACH = 27; // metres from the foot of a street lamp to where its light is lost

/**
 * Where the lamps shine among what stands in a town's streets.
 *
 * @param {readonly import('../../geometry/towns/street-fittings.js').Fitting[]} items What stands there (`planQuarter(...).fittings.items`).
 * @returns {{ x: number, y: number, z: number, high: number, kind: string }[]} The place of each light, metres, and how `high` it hangs over the ground.
 */
export const lampsOf = items =>
  items
    .filter(({ kind }) => ['lamp', 'lantern', 'bracket'].includes(kind) || kind in ROAD_LAMPS)
    .map(item => ({ ...item, y: item.y ?? 0 })) // rows of `furnishWays` do not know the ground's height, and only that over it counts here
    .flatMap(item =>
      (item.kind in ROAD_LAMPS
        ? roadLampLights(item)
        : item.kind === 'lamp' && item.twin
          ? [lampLight(item, 1), lampLight(item, -1)]
          : [lampLight(item)]
      ).map(({ x, y, z }) => ({
        x,
        y,
        z,
        high: y - item.y,
        kind: item.kind,
      })),
    );

/**
 * Lets the street lamps, shops and signs of a town light its streets.
 *
 * @param {ReturnType<typeof import('./city-material.js').cityUniforms>} uniforms What the town's surfaces share: takes the map.
 * @param {object} town
 * @param {readonly import('../../geometry/towns/street-fittings.js').Fitting[]} town.items What stands in the streets
 *   (`planQuarter(...).fittings.items`).
 * @param {readonly object[]} [town.houses=[]] Its houses (`planQuarter(...).houses`), whose shops and halls shine out.
 * @param {readonly import('../../math/light/lamp-texels.js').Glow[]} [town.more=[]] Whatever else of its own a world lights the ground with.
 * @param {number} [town.strength=1] How many times as bright as a street's usual ones the lamps are.
 * @param {number} [town.reach=27] How far a lamp's light reaches over the ground, metres.
 */
export function lightStreets(uniforms, { items, houses = [], more = [], strength = 1, reach = REACH }) {
  const lamps = lampsOf(items).map(({ x, z, high, kind }) =>
      kind === 'bollardLamp'
        ? { x, z, height: high, reach: Math.min(reach, BOLLARD.reach), strength: strength * BOLLARD.strength }
        : {
            ...{ x, z, height: Math.max(2.4, high * SHADED), reach },
            strength: strength * (kind === 'lamp' || kind === 'roadLamp' ? 1 : 0.9),
          },
    ),
    shelters = items
      .filter(({ kind, long = STOP_FORM.long, lit = true }) => kind === 'stop' && long > 0 && lit)
      .map(item => ({ x: item.x, z: item.z, ...SHELTER })),
    colours = uniforms.uGlowColours,
    map = glowTexels([...lamps, ...shelters, ...houses.flatMap(house => houseGlows(house)), ...more], { compact: !!colours });
  // A red texture reads back with alpha one. Silence the unused sign lights until a colour map takes its place.
  if (colours && map.data.length === map.width * map.height) {
    colours.palette ??= colours.value;
    colours.value = colours.palette.clone().multiplyScalar(0);
  } else if (colours?.palette) {
    colours.value = colours.palette;
    colours.palette = null;
  }
  uniforms.uLampMap.value = lampMapTexture(map);
  uniforms.uLampRect.value.fromArray(map.rect);
}
