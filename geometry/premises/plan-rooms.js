/**
 * The rooms of a storey out of the cuts a plan tells: an outline cut by lines or smaller outlines into parts, and those again. Worker-safe.
 *
 * ```js
 * const rooms = cutRooms({ cut: 'z', at: [5], parts: [{ name: 'hall' }, { cut: 'x', into: 3, part: { name: 'class' } }] }, [[0, 0], [0, 12], [18, 12], [18, 0]]);
 * // hall, class1, class2, class3, each with the convex `parts` of its floor and the lines `round` it
 * const landing = cutRooms({ inset: [[2, 0], [2, 4], [5, 4], [6, 3], [6, 0]], parts: [{ name: 'well', over: 'hall' }, { name: 'gallery', sides: { well: 'open' } }] }, [[0, 0], [0, 7], [9, 7], [9, 0]]);
 * ```
 *
 * @level part
 * @need a storey parted into rooms by a few lines
 * @module
 */
import { cleanOutline, convexParts, splitByLine } from '../../math/plane/polygon-cut.js';
import { polygonArea } from '../../math/plane/polygon.js';
import { outlineRound } from '../../math/plane/shared-edges.js';
import { patchedFloor } from './floor-patches.js';

/** The thickness of a floor with the ceiling's slab under it, metres. */
export const SLAB = 0.3;
/** How far a house's outer walls go down under its lowest floor, metres: the land beside may lie lower, on a slope by a storey. */
export const FOOTING = 6;

/**
 * How high over its floor a room's ceiling hangs, metres: under the slab of the floor above, or lower where it says so.
 *
 * @param {{ height: number, ceiling: { high?: number } | null }} room Of `readBuilding`.
 * @returns {number}
 */
export const ceilingOf = ({ height, ceiling }) => Math.min(ceiling?.high ?? Infinity, height - SLAB);

const FAR = 1e4, // metres: a cut runs past everything
  LEAST_ROOM = 0.3; // square metres

const spanOf = (parts, axis) => {
  const all = parts.flat().map(point => point[axis]);
  return [Math.min(...all), Math.max(...all)];
};

// The lines of a cut, each with the part of smaller numbers (or the left one) to its left.
function linesOf(cut, parts, where) {
  if (cut.line) return [cut.line];
  const axis = cut.cut === 'x' ? 0 : cut.cut === 'z' ? 1 : -1;
  if (axis < 0) throw new TypeError(`${where}: a cut goes by 'x', by 'z' or along a \`line\` (it is ${JSON.stringify(cut.cut)})`);
  const [low, high] = spanOf(parts, axis),
    at = cut.at ?? Array.from({ length: cut.into - 1 }, (_, i) => low + ((high - low) * (i + 1)) / cut.into);
  // the left of one who looks along a line is the side its first part lies on
  return at.map(value => (axis ? [[-FAR, value], [FAR, value]] : [[value, FAR], [value, -FAR]])); // prettier-ignore
}

function cutRoom(told, parts, where, found) {
  if (told.inset) {
    if (told.parts?.length !== 2) throw new TypeError(`${where}: an inset needs two parts, inside and outside`);
    const { own, laid } = patchedFloor(parts, [{ outline: told.inset }]);
    if (!own.length || !laid[0].parts.length) throw new RangeError(`${where}: an inset must leave floor on both sides`);
    cutRoom(told.parts[0], laid[0].parts, where, found);
    cutRoom(told.parts[1], own, where, found);
    return;
  }
  const isCut = told.cut !== undefined || told.line !== undefined;
  if (!isCut) {
    found.push({ told, parts });
    return;
  }
  if (!told.line && !told.at && !(told.into >= 1))
    throw new TypeError(`${where}: a cut needs \`at\`, its lines, or \`into\`, how many equal parts`);
  const lines = linesOf(told, parts, where),
    rooms = told.part
      ? Array.from({ length: lines.length + 1 }, (_, i) => ({ ...told.part, name: `${told.part.name}${i + 1}` }))
      : told.parts;
  if (rooms?.length !== lines.length + 1)
    throw new TypeError(
      `${where}: ${lines.length} cuts by ${told.cut ?? 'a line'} make ${lines.length + 1} parts (there are ${rooms?.length ?? 0})`,
    );
  let rest = parts;
  lines.forEach(([a, b], i) => {
    const here = [],
      beyond = [];
    for (const part of rest) {
      const { left, right } = splitByLine(part, a, b);
      if (left) here.push(left);
      if (right) beyond.push(right);
    }
    if (!here.length)
      throw new RangeError(
        `${where}: nothing lies before the cut ${i + 1} by ${told.cut ?? 'a line'}${told.at ? ` at ${told.at[i]}` : ''}`,
      );
    cutRoom(rooms[i], here, where, found);
    rest = beyond;
  });
  if (!rest.length)
    throw new RangeError(`${where}: nothing lies beyond the last cut by ${told.cut ?? 'a line'}${told.at ? ` at ${told.at.at(-1)}` : ''}`);
  cutRoom(rooms.at(-1), rest, where, found);
}

/**
 * Parts a storey into its rooms.
 *
 * @param {object | object[]} rooms A room, a cut (`{ cut: 'x' | 'z', at | into, parts | part }`, `{ line, parts }`, `{ inset, parts }`), or a list of rooms with an `outline` each.
 *   An `inset` is an outline in metres. Its two parts take the floor inside and the rest, respectively.
 * @param {number[][]} outline The storey's.
 * @param {string} [where='The storey'] What an error names.
 * @returns {{ name: string, told: object, parts: number[][][], round: number[][][], area: number }[]} `parts` are convex pieces of its floor, `round` the lines round it,
 *   to the middle of the walls between two rooms.
 */
export function cutRooms(rooms, outline, where = 'The storey') {
  const found = [];
  if (Array.isArray(rooms))
    for (const told of rooms) {
      if (!told.outline) throw new TypeError(`${where}: a list of rooms needs an \`outline\` for each ("${told.name}" has none)`);
      found.push({ told, parts: convexParts(told.outline) });
    }
  else cutRoom(rooms, convexParts(cleanOutline(outline)), where, found);
  const names = new Set();
  return found.map(({ told, parts }) => {
    const { name } = told,
      area = parts.reduce((sum, part) => sum + polygonArea(part), 0);
    if (!name) throw new TypeError(`${where}: every room has a \`name\``);
    if (names.has(name)) throw new TypeError(`${where}: two rooms are named "${name}"`);
    if (area < LEAST_ROOM) throw new RangeError(`${where}: "${name}" has ${area.toFixed(2)} square metres of floor`);
    names.add(name);
    return { name, told, parts, round: outlineRound(parts), area };
  });
}
