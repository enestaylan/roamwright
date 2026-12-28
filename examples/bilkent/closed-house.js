/**
 * The plan of a house whose entrance hall is all one may walk into: its other rooms are there behind their windows, and the doors to them are shut.
 *
 * @module
 */
import { DRESSED } from './dress.js';

/**
 * @param {object} house `name`, `at`, `y`, `turn`, `outline`, `front`, `fronts`, `roof` and `style` as every plan has them, and:
 * @param {(number | object)[]} house.storeys Their heights, metres, from the ground up; `{ height, outline, front }` for one that differs.
 * @param {(number | null)[]} house.hall `[x0, z0, x1, z1]` of its entrance hall; null where the hall reaches to the outer wall.
 * @param {object} house.door The outer door, in the hall, and
 * @param {object[]} [house.things] what stands there.
 * @returns {object} A plan.
 */
export function closedHouse({ storeys, hall: [x0, z0, x1, z1], door, things, style, ...house }) {
  const shut = name => ({ name, serves: 'office', sign: null, lamps: { every: 4 } }),
    within = (cut, low, high, inner, names) => {
      const parts = [low !== null && shut(names[0]), inner, high !== null && shut(names[1])].filter(Boolean),
        at = [low, high].filter(value => value !== null);
      return at.length ? { cut, at, parts } : inner;
    },
    beyond = x0 !== null ? 'west' : x1 !== null ? 'east' : z0 !== null ? 'north' : 'south',
    hall = {
      ...{ name: 'hall', floor: { surface: 'granite', colour: 0xb1aca2, wear: 0.15 }, things },
      doors: [door, { to: beyond, wide: 1.7, leaves: 2, barred: true }],
    };
  return {
    ...house,
    style: {
      ...DRESSED,
      wall: { surface: 'paint', colour: 0xeeece6, wear: 0.08, skirting: { colour: 0x8c8a84, surface: 'granite' } },
      ...style,
    },
    storeys: storeys.map((storey, i) => ({
      ...(typeof storey === 'number' ? { height: storey } : storey),
      rooms: i ? shut('rooms') : within('x', x0, x1, within('z', z0, z1, hall, ['north', 'south']), ['west', 'east']),
    })),
  };
}
