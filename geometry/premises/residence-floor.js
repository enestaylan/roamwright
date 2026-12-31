/**
 * The floors of a house where many live: bedrooms in a row along a corridor, each with its own window, its bed on the other side than the next one's, and a closed
 * shell opened to them without a change to its fronts. All of it is data for `readBuilding`. Worker-safe.
 *
 * ```js
 * import { bedroomsAlong, linesBetween, openShell } from 'roamwright/geometry/premises/residence-floor.js';
 * import { shellPlan } from 'roamwright/geometry/premises/shell-plan.js';
 *
 * const shell = shellPlan({ name: 'Hostel', at: [0, 0], outline: [[0, 0], [0, 7], [12, 7], [12, 0]], doors: [[0, 1]], storeys: [{ height: 3 }] });
 * const lines = linesBetween([1.5, 4.5, 7.5, 10.5], 0, 12); // the middles of its windows
 * const rooms = {
 *   cut: 'z', at: [2],
 *   parts: [{ name: 'way', doors: [{ at: [0, 1] }] }, { cut: 'x', at: lines.slice(1, -1), parts: bedroomsAlong({ along: 'x', lines, window: 7, walk: 2, to: 'way', first: 101 }) }],
 * };
 * export const hostel = openShell(shell, { 0: { rooms } });
 * ```
 *
 * @level place
 * @need the bedrooms of a dormitory, a hostel or a barracks along their corridor; a closed house opened with rooms
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { bedroom, doorOfBedroom, sleepersIn } from '../rooms/dwelling-uses.js';

const INNER = 0.075, // metres of a wall between two rooms on each side of its line
  COVERS = [0x8c9bb0, 0xa8584c, 0xd9d3c4, 0x6f8a78, 0x3f4c63, 0xc9a45c, 0x9a7f99, 0xe6e4df],
  CHAIRS = [0x23262b, 0x3c4a57, 0x6b2f33];

/**
 * Lines for the walls between rooms, each midway from one window, or group of windows, to the next.
 * @param {number[]} middles Of the windows, in any order. @param {number} from Where the row begins. @param {number} to Where it ends.
 * @returns {number[]} From the smaller to the larger, both ends among them.
 */
export function linesBetween(middles, from, to) {
  const own = middles.filter(at => at > from && at < to).sort((a, b) => a - b);
  return [from, ...own.slice(1).map((at, i) => (at + own[i]) / 2), to];
}

/**
 * Bedrooms side by side, for as many as each has room for; no two that are neighbours alike.
 * @param {object} o
 * @param {'x' | 'z'} o.along Which way the row runs.
 * @param {number[]} o.lines The walls between them with both ends, as `linesBetween` gives them.
 * @param {number} o.window Where their outer wall is on the other axis. @param {number} o.walk Where the wall of their doors is.
 * @param {string} o.to The room their doors lead to. @param {number} o.first The number of the first one.
 * @param {number} [o.step=1] From one number to the next. @param {number} [o.seed=1]
 * @param {number | number[]} [o.most=3] No more than so many sleep in one, or in each by its place in the row. @param {number} [o.wood] Of their furniture. @param {number[]} [o.covers]
 * @param {number} [o.dries] In what share of them washing dries by the window, as `bedroom` has it; 0 for none.
 * @param {number} [o.outer=0.35] How thick the outer wall is, metres.
 * @param {number[]} [o.ends] How much of the walls at the row's two ends is within it: half an inner wall, or `outer`. @param {object} [o.door] More words of each door. @param {object} [o.more] More words of each room.
 * @returns {object[]} The rooms, as the `parts` of a cut.
 */
export function bedroomsAlong({
  along,
  lines,
  window,
  walk,
  to,
  first,
  step = 1,
  seed = 1,
  most = 3,
  wood,
  covers = COVERS,
  dries,
  outer = 0.35,
  ends = [INNER, INNER],
  door = {},
  more = {},
}) {
  const deep = Math.abs(walk - window) - outer - 0.08,
    out = Math.sign(walk - window), // from its window to its door
    rightward = along === 'x' ? out : -out, // which way along the row its right side lies, for one who looks at its window with the door behind him
    chance = mulberry32(seed * 7907 + first);
  return lines.slice(1).map((end, i) => {
    const [low, high] = [lines[i] + (i ? INNER : ends[0]), end - (i < lines.length - 2 ? INNER : ends[1])],
      wide = high - low,
      sleepers = Math.min([most].flat()[i] ?? most, sleepersIn(wide, deep)),
      isMirrored = i % 2 === 1,
      off = doorOfBedroom(sleepers, wide, isMirrored) * rightward,
      place = (low + high) / 2 + off,
      from = Math.floor(chance() * covers.length);
    return {
      name: String(first + i * step),
      use: bedroom({
        ...{ sleepers, deep, isMirrored, dries, ...(wood !== undefined && { wood }) },
        covers: [0, 1, 2].map(j => covers[(from + j * 3) % covers.length]),
        cloth: CHAIRS[Math.floor(chance() * CHAIRS.length)],
        left: 0.6 + chance() * 2.2,
        seed: seed * 131 + first + i * step,
      }),
      serves: 'bedroom',
      doors: [{ to, at: along === 'x' ? [place, walk] : [walk, place], wide: 0.9, ...door }],
      ...more,
    };
  });
}

const partsOf = rooms => (Array.isArray(rooms) ? rooms.flatMap(partsOf) : rooms.parts ? rooms.parts.flatMap(partsOf) : [rooms]),
  outerDoors = rooms => partsOf(rooms).flatMap(({ doors = [] }) => doors.filter(door => door.at && !door.to));

/**
 * A house that was shut, with rooms on some of its floors. Its outside stays as it was, but for the leaves painted into a doorway that has a door of its own now.
 * @param {object} plan Of `shellPlan` or what is made with it.
 * @param {Object<string, object>} floors By their numbers, 0 the ground floor, -1 the cellar: `rooms`, `stairs` and whatever else a storey has.
 * @param {object} [more] What the whole house has besides, `lifts` and `style`.
 * @returns {object} A plan for `readBuilding`. A floor that is not told keeps its one empty room behind shut doors.
 */
export function openShell(plan, floors, more = {}) {
  const ground = plan.cellars,
    doors = Object.values(floors).flatMap(({ rooms }) => outerDoors(rooms)),
    isOpened = ([x, z]) => doors.some(({ at }) => Math.hypot(at[0] - x, at[1] - z) < 0.6),
    things = (plan.around?.things ?? []).filter(({ thing, places }) => thing !== 'glazedEntrance' || !places.every(isOpened));
  return {
    ...plan,
    ...more,
    storeys: plan.storeys.map((storey, i) => ({ ...storey, ...floors[i - ground] })),
    around: { ...plan.around, things },
  };
}
