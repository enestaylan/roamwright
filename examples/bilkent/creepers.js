/**
 * The ivy and the creeper on the walls of the campus: `data/creepers.js` set out on the true fronts of its houses, by a worker.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { coverFronts } from 'roamwright/geometry/premises/covered-fronts.js';
import { withNeighbours } from 'roamwright/geometry/premises/houses-beside.js';
import { BUILDINGS, plans } from './buildings.js';
import { terrace } from './buildings/v.js';
import { STAFF_ROWS } from './data/staff-houses.js';
import { CREEPERS, STONE_IVY, TERRACE_IVY } from './data/creepers.js';

// The feet of the houses of stone, whose plans are their own workers': blind houses as high as the ivy on them comes.
const rowOf = way => STAFF_ROWS.find(house => house.way === way),
  stoneFeet = () =>
    STONE_IVY.map(({ way, floor, high, ...wall }) => [
      {
        ...{ name: `${way}`, at: [0, 0], y: floor, outline: readMapLine(rowOf(way).line) },
        ...{
          front: { windows: null },
          storeys: [{ height: high, rooms: { name: 'behind', doors: [{ at: readMapLine(rowOf(way).door)[0] }] } }],
        },
      },
      [wall],
    ]);

/**
 * @param {(x: number, z: number) => number} groundAt The height of the land, metres.
 * @param {number} seed
 * @returns {{ names: string[], rows: Float32Array }[]} Beds for `createPlantBeds`, one for each of the engine's patches.
 */
export function creepersOnWalls(groundAt, seed) {
  const beds = new Map(),
    houses = withNeighbours(plans),
    named = file => houses.find(({ name }) => name === [BUILDINGS[file].default].flat()[0].name),
    covers = [...Object.entries(CREEPERS).map(([file, walls]) => [named(file), walls]), [terrace, TERRACE_IVY], ...stoneFeet()];
  for (const [plan, walls] of covers) {
    const covered = coverFronts(
      readBuilding(plan),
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
