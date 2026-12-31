/**
 * Houses on a slope whose two halves stand half a storey apart, a stair between them: each half has its own windows, all at one height over its floors, and the lower half bears the number.
 *
 * ```js
 * import { splitHouses } from 'roamwright/geometry/premises/split-houses.js';
 * const halves = [
 *   { outline: [[0, 0], [0, 6], [8, 6], [8, 0]], door: [6.5, 6], windows: [{ near: [3, 6], at: [3], width: 2, panes: [2, 1] }] },
 *   { outline: [[7.9, 0], [7.9, 5.9], [16, 5.9], [16, 0]], door: [9, 5.9], windows: [{ near: [16, 3], at: [3] }] },
 * ]; // prettier-ignore
 * const row = splitHouses(
 *   { halves, up: 1.4, levels: [2.9, 2.8, 2.8], window: { sill: 0.95, head: 2.1, width: 1.6 }, entry: { wide: 1.5, high: 2.2 } },
 *   [{ name: 'House 4', number: 4, at: [0, 0], turn: 0, y: 2 }],
 * );
 * ```
 *
 * @level place
 * @need houses in two halves half a storey apart, as a slope takes them
 * @module
 */
import { leavesAt, letters, shellPlan } from './shell-plan.js';

// The windows of a half: its ground floor's stand `lift` metres higher in their wall, and there are none on it in the wall of the door.
const frontsOf = ({ windows, door }, { window, levels }, lift) =>
  windows.flatMap(({ near, ...own }) => {
    const all = { ...window, ...own },
      isByDoor = near[1] === door[1];
    return [
      { near, storeys: levels.map((_, k) => k).slice(1), windows: all },
      ...(isByDoor ? [] : [{ near, storeys: [0], windows: { ...all, sill: all.sill + lift, head: all.head + lift } }]),
    ];
  });

/**
 * Repeats a house of two halves on a slope.
 *
 * @param {object} plan
 * @param {{ outline: number[][], door: number[], tiles?: number[][], windows: { near: number[], at: number[] }[] }[]} plan.halves The lower half and the upper one, in one frame, metres: the `outline`, the middle of the
 *   `door` at the face of the wall towards +z, what of it the roof covers (`tiles`, the whole outline unless told), and in which walls windows are (`near` a place of the wall, `at` metres along it, with words over those of `window`).
 *   The two may overlap by a hand's breadth, but no wall of one lies in one of the other.
 * @param {number} plan.up Metres from the floors of the lower half to those of the upper one.
 * @param {number[]} plan.levels The heights of the storeys in metres. @param {object} plan.window What the windows of all fronts are (`sill` and `head` over the floor).
 * @param {{ wide: number, high: number, color?: number }} plan.entry The door of each half and its leaves.
 * @param {{ place: number[], y: number, high: number, color: number } | null} [plan.sign] Where the number stands on the lower half, `[x, z, yaw]`.
 * @param {{ out: number, widths: number[], surface?: string, colour?: number } | null} [plan.way] What leads to both doors from `out` metres before the house, each half's as wide as it says.
 * @param {object} [plan.front] The front of both halves. @param {object | null} [plan.roof] Their roof.
 * @param {(name: string) => string} [plan.upperName] What the upper half of a house is called.
 * @param {object[]} rows Each house: `name`, `number`, `at`, `turn` and `y` as every plan has them, with words of its own for `front`, `services` and more `ways` of the lower half.
 * @returns {object[]} Closed houses, two for each row, the lower half first.
 */
export function splitHouses(plan, rows) {
  const { halves, up, levels, entry, sign = null, way = null, roof = null, front = {}, upperName = name => `${name}, upper half` } = plan;
  return rows.flatMap(({ name, number, front: ownFront, services = {}, ways = [], ...site }) =>
    halves.map((half, i) => {
      const lift = i * up,
        [x, z] = half.door,
        ownWay = way && { line: [[x, z + 0.05], [x, way.out]], width: way.widths[i], surface: way.surface, colour: way.colour }; // prettier-ignore
      return shellPlan({
        ...{ ...site, name: i ? upperName(name) : name, outline: half.outline },
        storeys: levels.map((height, k) => ({ height: k ? height : height + lift })),
        doors: [{ at: half.door, wide: entry.wide, high: entry.high }],
        front: { ...front, ...ownFront, windows: null },
        fronts: frontsOf(half, plan, lift),
        ...(roof && { roof: { ...roof, parts: [half.tiles ?? half.outline] } }),
        around: {
          services: { ...services, seed: number },
          things: [
            leavesAt([x, z - 0.1, 0], entry),
            ...(sign && !i ? [letters(String(number), sign.place, sign.y, { high: sign.high, color: sign.color })] : []),
          ],
          ways: [...(ownWay ? [ownWay] : []), ...(i ? [] : ways)],
        },
      });
    }),
  );
}
