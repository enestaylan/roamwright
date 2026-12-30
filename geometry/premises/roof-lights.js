/**
 * Glass let into the flat roof over a room: the hole through ceiling and roof with its lined shaft, the frame that stands out of the roof round it, and
 * its pane. A plan says `rooflights` in a room; `readBuilding` reads them, the room's own faces and the outside's build each their side. Worker-safe.
 *
 * ```js
 * const building = readBuilding({
 *   name: 'Drawing room',
 *   outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   storeys: [{ height: 3.6, rooms: { name: 'room', rooflights: { at: [[4, 4, 1, 3], [8, 4, 1, 3]], high: 0.4 }, doors: [{ at: [6, 8] }] } }],
 * });
 * console.log(roofLightsOver(building.storeys[0]).length); // 2
 * ```
 *
 * @level part
 * @need daylight from above in a room under a flat roof
 * @module
 */
import { OPEN_SKY, wallFrame } from '../builder/city-surface.js';
import { cutBy } from '../../math/plane/polygon-cut.js';
import { polygonArea } from '../../math/plane/polygon.js';
import { layRidgePanes, layRidgeSteel, readRidge } from './glass-ridge.js';
import { lay } from './level-faces.js';

/**
 * How they are where the plan does not say: metres they stand out of the roof, how broad their frame is, whether they are round, and the colours of
 * the frame, of the shaft and of the glass from above; `pitched`, the ridge of glass over it as `readRidge` takes it.
 */
export const ROOF_LIGHT = Object.freeze({
  high: 0.25,
  frame: 0.1,
  round: false,
  colour: 0x6b7074,
  lining: 0xe6e2d8,
  glass: 0x38464f,
  pitched: null,
});

const ROUND = 20; // sides of a round one

const square = ([x, z, wide, deep], more = 0) => {
  const [half, long] = [wide / 2 + more, deep / 2 + more];
  return [[x - half, z - long], [x - half, z + long], [x + half, z + long], [x + half, z - long]]; // prettier-ignore
};

// The outline of one, `more` metres broader on every side: with corners, or as round as it is wide and deep.
function outlineOf(at, more, round) {
  if (!round) return square(at, more);
  const [x, z, wide, deep = wide] = at;
  return Array.from({ length: ROUND }, (_, i) => {
    const angle = ((i + 0.5) * 2 * Math.PI) / ROUND;
    return [x - (wide / 2 + more) * Math.cos(angle), z + (deep / 2 + more) * Math.sin(angle)];
  });
}

/**
 * Reads what a room of a plan says of them.
 *
 * @param {number[][] | { at: number[][], high?: number, frame?: number, round?: boolean, colour?: number, lining?: number, glass?: number, pitched?: object | true }} [told] Each `[x, z, wide, deep]` (`deep` may be left out of a `round` one), metres
 *   in the plan's own frame, `x` and `z` its middle; or these under `at`, with how they are.
 * @param {object} room Its `parts`, `where` it is, and whether its ceiling `isOpenAbove`.
 * @param {number[][][]} [over=[]] What the storey above covers.
 * @returns {object[]} Each with its `hole`, counter-clockwise from above, and the words of {@link ROOF_LIGHT}.
 */
export function readRoofLights(told, room, over = []) {
  if (!told) return [];
  const { parts, where, isOpenAbove } = room;
  const { at, ...words } = Array.isArray(told) ? { at: told } : told,
    unknown = Object.keys(words).find(word => !(word in ROOF_LIGHT));
  if (unknown) throw new TypeError(`${where}: a roof light has no word "${unknown}". It has at, ${Object.keys(ROOF_LIGHT).join(', ')}.`);
  if (isOpenAbove) throw new TypeError(`${where}: its ceiling is open already, there is no roof to let a light into`);
  const looks = { ...ROOF_LIGHT, ...words },
    shareOf = (hole, pieces) => pieces.reduce((sum, piece) => sum + polygonArea(cutBy(hole, piece).inside ?? []), 0);
  return at.map((each, i) => {
    const hole = outlineOf(each, 0, looks.round),
      whole = polygonArea(hole);
    if (shareOf(hole, parts) < whole * 0.999)
      throw new RangeError(`${where}: roof light ${i} at ${each.slice(0, 2)} is not all over its room`);
    const rim = outlineOf(each, looks.frame, looks.round);
    if (shareOf(rim, over) > 0.001) throw new RangeError(`${where}: roof light ${i} at ${each.slice(0, 2)} has the storey above over it`);
    return { ...looks, hole, rim, pitched: looks.pitched && readRidge(looks.pitched, hole, where) };
  });
}

/**
 * All of a storey.
 *
 * @param {{ rooms: { rooflights: object[], cell: number }[] }} storey
 * @returns {object[]} Each with the `cell` it lights.
 */
export const roofLightsOver = ({ rooms }) => rooms.flatMap(({ rooflights, cell }) => rooflights.map(each => ({ ...each, cell })));

/**
 * What is left of a ceiling or a roof round their holes.
 *
 * @param {number[][][]} pieces Convex. @param {object[]} lights @param {'hole' | 'rim'} [by='hole']
 * @returns {number[][][]}
 */
export const roundRoofLights = (pieces, lights, by = 'hole') =>
  lights.reduce((list, light) => list.flatMap(piece => cutBy(piece, light[by]).outside), pieces);

// The upright faces round an outline, looking in or out.
function sides(faces, outline, [low, top], looksIn) {
  outline.forEach((corner, i) => {
    const next = outline[(i + 1) % outline.length],
      { frame, length } = looksIn ? wallFrame(next, corner, 0) : wallFrame(corner, next, 0);
    faces.place(frame, OPEN_SKY);
    faces.panel(0, low, length, top);
  });
}

/**
 * One seen from its room: its shaft and its pane.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Those of the room. @param {import('../builder/city-surface.js').CityFaces} panes Those of its glass.
 * @param {object} light Of `readRoofLights`.
 * @param {number[]} up `[ceiling, roof]`, metres.
 * @param {(faces: object, stuff: object) => void} use Sets the faces' stuff.
 * @returns {{ x: number, y: number, z: number, w: number, h: number, nx: number, ny: number, nz: number, weight: number }} The window it is for the room's baked light.
 */
export function buildRoofLightShaft(faces, panes, light, [ceiling, roof], use) {
  const { hole, high, lining } = light,
    top = roof + high;
  use(faces, { surface: 'paint', colour: lining, wear: 0.05 });
  sides(faces, hole, [ceiling, top], true);
  if (light.pitched) {
    for (const looks of [1, -1]) layRidgePanes(panes, light.pitched, top - 0.02, looks);
    layRidgeSteel(faces, light.pitched, top, true);
  } else for (const looks of [1, -1]) lay(panes, hole, () => top - 0.02, looks);
  const [x0, x1, z0, z1] = [0, 1].flatMap(axis => [
    Math.min(...hole.map(point => point[axis])),
    Math.max(...hole.map(point => point[axis])),
  ]);
  return { x: (x0 + x1) / 2, y: roof, z: (z0 + z1) / 2, w: x1 - x0, h: z1 - z0, nx: 0, ny: -1, nz: 0, weight: 0.7 };
}

/**
 * One seen from above: the frame that stands out of the roof, and the dark glass it has for as long as its room is not there.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces @param {import('../builder/city-surface.js').CityFaces} lids
 * @param {object} light @param {number} roof Metres.
 * @param {(faces: object, stuff: object) => void} use
 */
export function buildRoofLightFrame(faces, lids, light, roof, use) {
  const { hole, rim, high, colour, glass } = light;
  use(faces, { surface: 'metal', colour, wear: 0.15 });
  sides(faces, rim, [roof, roof + high], false);
  for (const piece of cutBy(rim, hole).outside) lay(faces, piece, () => roof + high);
  use(lids, { surface: 'metal', colour: glass, wear: 0 });
  if (light.pitched) {
    layRidgeSteel(faces, light.pitched, roof + high);
    layRidgePanes(lids, light.pitched, roof + high - 0.02, 1);
  } else lay(lids, hole, () => roof + high - 0.02);
}
