/**
 * The houses of a world one walks into, known by their plans before any of them stands: which of them a place is, and its main door. So whoever comes to a
 * house by its address is given their spot before its door, and that spot is kept free, while the walls are still to be built. Worker-safe.
 *
 * ```js
 * const fronts = createHouseFronts([
 *   {
 *     ...{ name: 'store', at: [40, 10], outline: [[0, 0], [0, 8], [12, 8], [12, 0]] },
 *     storeys: [{ height: 3.4, rooms: { name: 'store', doors: [{ at: [6, 8], wide: 1.8 }] } }],
 *   },
 * ]);
 * fronts.doorOf({ x: 46, z: 14 }).z; // 18: the middle of its sill
 * ```
 *
 * @level part
 * @need the main door of the house that a place is, known before the house is built
 * @module
 */
import { doorsOut, mainDoor, planAt } from './doors-out.js';

/**
 * Reads them, each once it is asked for.
 *
 * @param {object[]} plans Each as `readBuilding` takes it.
 * @param {object} [options]
 * @param {(plan: object) => object | undefined} [options.buildingOf] The building of a plan, where it was read already (`readBuilding`): it is not read again.
 * @returns {{ houseOf: (place: { x: number, z: number, reach?: number }) => object | null, doorsOf: (plan: object) => ReturnType<typeof doorsOut>,
 *   doorOf: (place: { x: number, z: number, reach?: number }) => ReturnType<typeof doorsOut>[number] | null }} `houseOf`: the plan of the house a place is, by where its name stands, null for one that is
 *   none of them; `doorsOf`: the doors from the street and open courts, excluding adjoining houses. `doorOf` gives the main street entrance.
 */
export function createHouseFronts(plans, { buildingOf = () => undefined } = {}) {
  const houses = new Map(),
    doors = new Map(),
    once = (kept, key, find) => {
      if (!kept.has(key)) kept.set(key, find());
      return kept.get(key);
    },
    houseOf = place => once(houses, place, () => planAt(plans, place, (place.reach ?? 0) / 2)),
    doorsOf = plan =>
      once(doors, plan, () => doorsOut(plan, { courts: true, building: buildingOf(plan), houses: plans.filter(other => other !== plan) }));
  return {
    ...{ houseOf, doorsOf },
    doorOf(place) {
      const plan = houseOf(place);
      return plan && mainDoor(doorsOf(plan));
    },
  };
}
