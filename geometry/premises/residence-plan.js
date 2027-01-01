/**
 * A whole residence told as data: the cuts of each floor, with rows of bedrooms that find their own walls between the windows, rooms whose use changes from
 * floor to floor, passages open to one another, and the finish of a room by what it is for. Worker-safe.
 *
 * ```js
 * import { residenceHouse } from 'roamwright/geometry/premises/residence-plan.js';
 * import { shellPlan } from 'roamwright/geometry/premises/shell-plan.js';
 *
 * const windows = { at: [1.5, 4.5, 7.5, 10.5].map(at => ({ at })), width: 1, sill: 0.9, head: 2.1 };
 * const shell = shellPlan({
 *   name: 'Hostel', at: [0, 0], outline: [[0, 0], [0, 7], [12, 7], [12, 0]], doors: [[0, 1]], storeys: [{ height: 3 }],
 *   front: { wall: { surface: 'render' }, windows: null }, fronts: [{ near: [6, 7], windows }],
 * });
 * const ground = {
 *   cut: 'z', at: [2.4],
 *   parts: [{ name: 'way', doors: [{ at: [0, 1] }] }, { row: 'x', lines: { wall: [6, 7], from: 0, to: 12 }, window: 7, walk: 2.4, to: 'way', first: 1 }],
 * };
 * export const hostel = residenceHouse(shell, { floors: [ground] }); // rooms 101 to 104
 * ```
 *
 * @level place
 * @need a dormitory, a hostel or a barracks with all its floors, told as a table and not as code
 * @module
 */
import { bedroomsAlong, linesBetween, openShell } from './residence-floor.js';
import { wallsOf } from './shell-plan.js';

const HUNDRED = 100; // the numbers a floor has to itself

/**
 * The middles of the windows a shell has in one wall, or of their groups.
 * @param {object} plan Of `shellPlan`, its `fronts` told with `at`. @param {number[]} near The middle of the wall. @param {'x' | 'z'} axis The one it runs along.
 * @returns {number[]} On that axis, in the plan's own metres.
 */
export function windowsAlong(plan, near, axis) {
  const { outline, fronts } = plan,
    isThere = place => Math.hypot(place[0] - near[0], place[1] - near[1]) < 1,
    i = wallsOf(outline).findIndex(wall => isThere(wall.near)),
    told = fronts.find(front => isThere(front.near) && Array.isArray(front.windows?.at));
  if (i < 0 || !told) throw new Error(`No wall with windows told by their places has its middle at ${near.join(', ')}.`);
  const [from, to] = [outline[i], outline[(i + 1) % outline.length]],
    way = axis === 'x' ? 0 : 1,
    long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return told.windows.at.map(({ at }) => from[way] + ((to[way] - from[way]) * at) / long);
}

// A row of bedrooms, cut between its windows. The last of a row may differ: it has the corner of the house, or a door round it.
function rowOf({ row, lines: told, first, last, seed = 0, ...rest }, { shell, floor, seed: own = 1, bedrooms }) {
  const lines = Array.isArray(told) ? told : linesBetween(windowsAlong(shell, told.wall, row), told.from, told.to),
    many = lines.length - 1,
    most = [rest.most ?? bedrooms?.most ?? 3].flat(),
    rooms = bedroomsAlong({
      ...{ ...bedrooms, ...rest, along: row, lines },
      first: (floor + 1) * HUNDRED + first,
      seed: own + floor + seed,
      most: Array.from({ length: many }, (_, i) => (i === many - 1 && last?.most) || (most[i] ?? most[0])),
    });
  if (last?.doors) rooms[many - 1] = { ...rooms[many - 1], doors: last.doors };
  return many === 1 ? rooms[0] : { cut: row, at: lines.slice(1, -1), parts: rooms };
}

/**
 * The rooms of one floor.
 * @param {object} told A room or a cut as `readBuilding` has them, and besides:
 *   `row`, the axis of a row of bedrooms, with `lines` (their walls, or `{ wall, from, to }`: between the windows of the wall whose middle is there), `first` (its number on the floor),
 *   `last` (`most` and `doors` of the last one) and the words of `bedroomsAlong`;
 *   `uses`, one for each floor from the ground up, over again from the first when they end;
 *   `opens`, the rooms it has no wall to;
 *   `ground` and `above`: one of two things, by the floor.
 * @param {object} house
 * @param {object} house.shell Whose windows the rows go by. @param {number} house.floor 0 the ground floor.
 * @param {number} [house.seed=1] @param {object} [house.bedrooms] Words of every row: `wood`, `covers`, `dries`, `most`, `more`. @param {Object<string, object>} [house.looks] Words of a room by its use.
 * @returns {object} As `rooms` of a storey.
 */
export function residenceRooms(told, house) {
  const { floor, looks = {} } = house;
  if (told.above) return residenceRooms(floor > 0 ? told.above : told.ground, house);
  if (told.row) return rowOf(told, house);
  const { uses, opens, parts, ...rest } = told,
    use = uses ? uses[floor % uses.length] : rest.use;
  return {
    ...(typeof use === 'string' && looks[use]),
    ...rest,
    ...(use && { use }),
    ...(opens && { sides: { ...Object.fromEntries(opens.map(name => [name, 'open'])), ...rest.sides } }),
    ...(parts && { parts: parts.map(part => residenceRooms(part, house)) }),
  };
}

/**
 * A shut house opened as a residence. Its outside stays as it was.
 * @param {object} shell Of `shellPlan` or what is made with it.
 * @param {object} o
 * @param {object[]} o.floors What `residenceRooms` takes, one for each floor from the ground up. @param {object[]} [o.stairs] They go up from every floor but the last.
 * @param {number} [o.seed] Varies the bedrooms and the furnishing and dressing of all floors, including cellars.
 * @param {object} [o.bedrooms] @param {Object<string, object>} [o.looks] As `residenceRooms` has them.
 * @param {object} [o.more] What the whole house has besides, `lifts` and `style`.
 * @returns {object} A plan for `readBuilding`.
 */
export function residenceHouse(shell, { floors, stairs = [], more, ...house }) {
  const storeys = floors.map((told, floor) => ({
    rooms: residenceRooms(told, { ...house, shell, floor }),
    ...(stairs.length && floor < floors.length - 1 && { stairs }),
  }));
  const plan = openShell(shell, Object.fromEntries(storeys.entries()), more);
  if (house.seed !== undefined) plan.style = { ...plan.style, furnishingSeed: house.seed };
  return plan;
}
