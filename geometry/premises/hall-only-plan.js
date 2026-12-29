/**
 * The plan of a house whose entrance hall is all one may walk into: its other rooms are there behind their windows, and the doors to them are shut. Worker-safe.
 *
 * ```js
 * const plan = hallOnlyPlan({
 *   name: 'laboratory',
 *   at: [30, -12],
 *   outline: [[0, 0], [0, 12], [18, 12], [18, 0]],
 *   storeys: [4.2, 3.6, 3.6],
 *   hall: [6, null, 12, 5],
 *   door: { at: [9, 0], wide: 1.8, leaves: 2 },
 * }); // as `readBuilding` takes it
 * ```
 *
 * @level part
 * @need a house among others of which only the entrance hall is worth walking into
 * @module
 */

/**
 * @param {object} house `name`, `at`, `y`, `turn`, `outline`, `style`, `front`, `fronts` and `roof` as every plan has them, and:
 * @param {(number | object)[]} house.storeys Their heights, metres, from the ground up; `{ height, outline, front }` for one that differs.
 * @param {(number | null)[]} house.hall `[x0, z0, x1, z1]` of its entrance hall; null where the hall reaches to the outer wall.
 * @param {object} house.door The outer door, in the hall.
 * @param {object[]} [house.things] What stands in the hall,
 * @param {object} [house.floor] and its floor, `{ surface, colour, wear }`.
 * @param {string} [house.serves='office'] What the shut rooms are, as it is told on their doors and seen behind their windows.
 * @returns {object} A plan, as `readBuilding` takes it.
 */
export function hallOnlyPlan({ storeys, hall: [x0, z0, x1, z1], door, things, floor, serves = 'office', ...house }) {
  const shut = name => ({ name, serves, sign: null, lamps: { every: 4 } }),
    within = (cut, [low, high], inner, names) => {
      const parts = [low !== null && shut(names[0]), inner, high !== null && shut(names[1])].filter(Boolean),
        at = [low, high].filter(value => value !== null);
      return at.length ? { cut, at, parts } : inner;
    },
    beyond = x0 !== null ? 'west' : x1 !== null ? 'east' : z0 !== null ? 'north' : 'south',
    hall = { name: 'hall', floor, things, doors: [door, { to: beyond, wide: 1.7, leaves: 2, barred: true }] };
  return {
    ...house,
    storeys: storeys.map((storey, i) => ({
      ...(typeof storey === 'number' ? { height: storey } : storey),
      rooms: i ? shut('rooms') : within('x', [x0, x1], within('z', [z0, z1], hall, ['north', 'south']), ['west', 'east']),
    })),
  };
}
