/**
 * What stands in a room, as arrays ready to be drawn: furnishing a hall is tenths of a second in one piece, which no frame can spare and a worker can.
 *
 * ```js
 * import { atOnce } from 'roamwright/runtime/frames/in-steps.js';
 * import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
 * import { buildCell } from 'roamwright/geometry/premises/room-faces.js';
 * import { furnishedRoom } from 'roamwright/geometry/premises/room-furniture.js';
 *
 * const plan = {
 *     name: 'Study',
 *     outline: [[0, 0], [0, 6], [8, 6], [8, 0]],
 *     storeys: [{ height: 3.2, rooms: { name: 'study', doors: [{ at: [4, 6], wide: 1 }], things: [{ thing: 'desk', places: [[4, 2, 0]] }] } }],
 *   },
 *   building = readBuilding(plan),
 *   { floors } = buildCell(building, building.cells[0]),
 *   { meshes, solids, lamps } = atOnce(furnishedRoom({ plan, id: 0, within: floors.get(0) }));
 * ```
 *
 * @level place
 * @need a room furnished without holding a frame
 * @module
 */
import { attributeStore } from '../meshes/geometry-view.js';
import { readBuilding } from './building-plan.js';
import { fittingSteps } from './room-fittings.js';

/**
 * The meshes of what `fittingSteps` found, one for each stuff, a few to a turn.
 *
 * @param {Awaited<ReturnType<typeof import('./room-fittings.js').fitRoom>>['fits']} fits
 * @returns {Generator<void, { stuff: string, thins: boolean, geometry: import('three').BufferGeometry }[]>}
 */
export function* furnitureMeshes(fits) {
  const made = [];
  for (const { builders, matrix, thins } of fits)
    for (const [stuff, builder] of Object.entries(builders)) {
      if (!builder.count) continue;
      made.push({ stuff, thins, geometry: builder.build().applyMatrix4(matrix) });
      builder.release();
      yield;
    }
  return made;
}

/**
 * The rows of goods on its shelves, a list to each frame they were told in.
 *
 * @param {Awaited<ReturnType<typeof import('./room-fittings.js').fitRoom>>['fits']} fits
 * @returns {{ rows: import('../props/stock-rows.js').StockRow[], matrix: import('three').Matrix4 }[]} `matrix` leads from that frame to the building's.
 */
export const goodsOf = fits => fits.filter(({ stock }) => stock.length).map(({ stock: rows, matrix }) => ({ rows, matrix }));

/**
 * The same as plain arrays, for a page to make its meshes of.
 *
 * @param {object} o
 * @param {object} o.plan As `readBuilding` takes it. @param {number} o.id The room's number in it. @param {number[][][]} o.within Its floor within its walls (`buildCell`). @param {boolean} [o.isStocked=false] Whether somebody paints the goods on its shelves: they come as `goods`, else they are among the meshes.
 * @returns {Generator<void, { meshes: { stuff: string, thins: boolean, parts: object }[], solids: object[], occluders: object[], lamps: object[], goods: ReturnType<typeof goodsOf> }>} `parts` as `geometryOf` takes them.
 */
export function* furnishedRoom({ plan, id, within, isStocked = false }) {
  const building = readBuilding(plan),
    { fits, solids, occluders, lamps } = yield* fittingSteps(building, building.rooms[id], within, { isStocked }),
    made = yield* furnitureMeshes(fits),
    meshes = made.map(({ stuff, thins, geometry: { attributes, index } }) => ({
      ...{ stuff, thins },
      parts: Object.fromEntries(
        Object.entries({ ...attributes, ...(index && { index }) }).map(([name, attribute]) => [name, attributeStore(attribute).array]),
      ),
    }));
  return { meshes, solids, occluders, lamps, goods: goodsOf(fits) };
}
