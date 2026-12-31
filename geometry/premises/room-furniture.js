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
 * What stands round a house, as a room without walls that nothing dresses: a thing at a time.
 *
 * @param {{ name: string, style: object, things: object[] }} open The house's name and style, and its things (`layAround`).
 * @param {object} [o] As `fittingSteps` takes them.
 * @returns {Generator} The steps, as `fittingSteps` gives them.
 */
export function openSteps({ name, style, things }, o) {
  const room = { id: null, name, y: 0, told: { things, dressing: null } };
  return fittingSteps({ name, style, rooms: [], stairs: [], walls: [] }, room, [], o);
}

const partsOf = ({ attributes, index }) =>
  Object.fromEntries(
    Object.entries({ ...attributes, ...(index && { index }) }).map(([name, attribute]) => [name, attributeStore(attribute).array]),
  );

// The meshes of one stuff as one: a terrace has some two hundred, each a draw of its own.
function* asOne(meshes) {
  const byKind = Map.groupBy(meshes, ({ stuff, parts }) => `${stuff} ${Object.keys(parts)}`),
    joined = [];
  for (const those of byKind.values()) {
    const [{ stuff, thins, parts: first }] = those,
      parts = {};
    let corners = 0;
    for (const name of Object.keys(first)) {
      const array = (parts[name] = new (name === 'index' ? Uint32Array : first[name].constructor)(
        those.reduce((sum, { parts: own }) => sum + own[name].length, 0),
      ));
      let at = 0;
      corners = 0;
      for (const { parts: own } of those) {
        if (name === 'index') for (let i = 0; i < own.index.length; i++) array[at + i] = own.index[i] + corners;
        else array.set(own[name], at);
        at += own[name].length;
        corners += own.position.length / 3;
        yield;
      }
    }
    joined.push({ stuff, thins, parts });
  }
  return joined;
}

/**
 * The same as plain arrays, for a page to make its meshes of; of what stands in the open round a house one mesh for each stuff.
 *
 * @param {object} o
 * @param {object} o.plan As `readBuilding` takes it. @param {object} [o.open] What stands round a house (`openSteps`), in place of a room: nothing else need be told. @param {number} o.id The room's number in it. @param {number[][][]} o.within Its floor within its walls (`buildCell`). @param {boolean} [o.isStocked=false] Whether somebody paints the goods on its shelves: they come as `goods`, else they are among the meshes.
 * @returns {Generator<void, { meshes: { stuff: string, thins: boolean, parts: object }[], solids: object[], occluders: object[], lamps: object[], goods: ReturnType<typeof goodsOf> }>} `parts` as `geometryOf` takes them.
 */
export function* furnishedRoom({ plan, open = null, id, within, isStocked = false }) {
  const building = open ? null : readBuilding(plan),
    { fits, solids, occluders, lamps } = yield* open
      ? openSteps(open, { isStocked })
      : fittingSteps(building, building.rooms[id], within, { isStocked }),
    made = yield* furnitureMeshes(fits),
    meshes = made.map(({ stuff, thins, geometry }) => ({ stuff, thins, parts: partsOf(geometry) }));
  return { meshes: open ? yield* asOne(meshes) : meshes, solids, occluders, lamps, goods: goodsOf(fits) };
}
