/**
 * The ivy and the creeper on the walls of the campus: `data/creepers.js` set out on the true fronts of its houses, by a worker.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { coverFronts } from 'roamwright/geometry/premises/covered-fronts.js';
import { withNeighbours } from 'roamwright/geometry/premises/houses-beside.js';
import { BUILDINGS, plans } from './buildings.js';
import { CREEPERS } from './data/creepers.js';

/**
 * @param {(x: number, z: number) => number} groundAt The height of the land, metres.
 * @param {number} seed
 * @returns {{ names: string[], rows: Float32Array }[]} Beds for `createPlantBeds`, one for each of the engine's patches.
 */
export function creepersOnWalls(groundAt, seed) {
  const beds = new Map(),
    houses = withNeighbours(plans);
  for (const [name, walls] of Object.entries(CREEPERS)) {
    const own = [BUILDINGS[name].default].flat()[0].name,
      covered = coverFronts(
        readBuilding(houses.find(plan => plan.name === own)),
        walls.map(wall => ({ ...wall, along: readMapLine(wall.along) })),
        { groundAt, seed },
      );
    for (const { names, rows } of covered) {
      const key = names.join();
      if (!beds.has(key)) beds.set(key, { names, rows: [] });
      beds.get(key).rows.push(...rows);
    }
  }
  return [...beds.values()].map(({ names, rows }) => ({ names, rows: Float32Array.from(rows.flat()) }));
}
