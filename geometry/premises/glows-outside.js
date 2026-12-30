/**
 * What of a house lights the ground before it by night: the lamps that stand and hang around it and in its courts, its lit eaves and the glazed fronts its doors stand in,
 * with the lit hall behind. Read from the same data the house is built from, for the map of light on a town's ground. Worker-safe.
 *
 * ```js
 * import { cityUniforms } from 'roamwright/rendering/towns/city-material.js';
 * import { lightStreets } from 'roamwright/rendering/towns/street-light-map.js';
 * import { glowsOutside } from 'roamwright/geometry/premises/glows-outside.js';
 *
 * const plan = { name: 'The house', outline: [[0, 0], [0, 8], [12, 8], [12, 0]], storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8] }] } }] },
 *   around = { things: [{ thing: 'wallGlobe', y: 2.2, places: [[4.6, 8, 0], [7.4, 8, 0]] }] };
 * lightStreets(cityUniforms(), { items: [], more: glowsOutside({ ...plan, around }) }); // two pools of light before the door
 * ```
 *
 * @level place
 * @need the light of a house's door lamps and glazed entrance on the ground by night
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';
import { kindOf } from '../../runtime/kinds/kinds.js';
import { GB } from '../builder/builder.js';
import { burningIn } from '../props/craft.js';
import { THINGS, buildThing } from '../props/thing-kinds.js';
import { nearestSide } from './level-faces.js';
import { layRibbedEave } from './ribbed-eave.js';

const LAMP = { reach: 15, bright: 1.5, least: 1.8 }, // metres; how bright the ground under a lamp is for the light its flame gives; and the lowest a lamp counts as
  FRONT = { wide: 4, reach: 14, bright: 0.75 }; // a glazed front, as wide as it says

const roomsIn = told => {
  if (!told) return [];
  if (Array.isArray(told)) return told;
  if (told.parts) return told.parts.flatMap(roomsIn);
  return told.part ? roomsIn(told.part) : [told];
};

/**
 * Finds them.
 *
 * @param {object} plan As `readBuilding` takes it; of it are read `outline`, `at`, `turn`, `storeys` and what stands `around` it.
 * @param {object} [o]
 * @param {object} [o.around] What stands around it; the plan's own word `around` unless given.
 * @param {number} [o.strength=1] How many times as bright as usual they are.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [o.list] The world's own kinds of things.
 * @returns {import('../../math/light/lamp-texels.js').Glow[]} In the world, `more` for `lightStreets`.
 */
export function glowsOutside({ outline, at = [0, 0], turn = 0, storeys, around: own }, { around = own, strength = 1, list } = {}) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    toWorld = ([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos],
    placed = ([x, z]) => ({ x, z }),
    rooms = storeys.flatMap(({ rooms }) => roomsIn(rooms)),
    lamps = [...(around?.things ?? []), ...rooms.filter(({ sky }) => sky).flatMap(({ things = [] }) => things.flat())]
      .filter(Boolean)
      .flatMap(({ thing, y = 0, places, ...told }) => {
        const { flame } = kindOf('thing', thing, { builtIn: THINGS, list });
        if (!flame) return [];
        const burning = burningIn(buildThing(new GB(), thing, { ...told, detail: 2 }, list)); // each bulb of a string where it hangs
        return places.flatMap(([x, z, yaw = 0]) =>
          burning.map(({ place: [u, v, w] }) => ({
            ...placed(toWorld([x + u * Math.cos(yaw) + w * Math.sin(yaw), z - u * Math.sin(yaw) + w * Math.cos(yaw)])),
            ...{ height: Math.max(LAMP.least, y + v), reach: LAMP.reach, strength: Math.min(1, flame.light * LAMP.bright * strength) },
          })),
        );
      }),
    fronts = rooms
      .flatMap(({ doors = [] }) => doors.filter(door => door.glazed && door.at && !door.to))
      .map(({ at: middle, glazed: { wide = FRONT.wide } }) => {
        const { side } = nearestSide(outline, middle),
          [[ax, az], [bx, bz]] = [outline[side], outline[(side + 1) % outline.length]],
          long = Math.hypot(bx - ax, bz - az),
          along = [(bx - ax) / long, (bz - az) / long],
          end = way => toWorld([middle[0] + (along[0] * way * wide) / 2, middle[1] + (along[1] * way * wide) / 2]),
          isOut = !insidePolygon(outline, middle[0] - along[1] * 0.2, middle[1] + along[0] * 0.2),
          [nx, nz] = isOut ? [-along[1], along[0]] : [along[1], -along[0]],
          out = [nx * cos + nz * sin, nz * cos - nx * sin];
        return { ...placed(end(-1)), to: end(1), out, reach: FRONT.reach, strength: Math.min(1, FRONT.bright * strength) };
      });
  // Each strip lights only the paving on the projecting side of the wall, like a long window.
  for (const eave of around?.eaves ?? []) {
    if (!eave.glow) continue;
    for (const strip of layRibbedEave(eave).lights) {
      const [x, z] = toWorld(strip.from),
        to = toWorld(strip.to),
        dx = to[0] - x,
        dz = to[1] - z,
        length = Math.hypot(dx, dz);
      if (length)
        fronts.push({ x, z, to, out: [-dz / length, dx / length], reach: FRONT.reach, strength: Math.min(1, strip.bright * strength) });
    }
  }
  return [...lamps, ...fronts];
}
