/**
 * A room furnished by its use: a study, a bedchamber, a hall to eat in. A use is a list of what stands in such a room and where, and a style
 * is told to all of it at once. A world gives a use of its own as a list like these, with its own kinds in it.
 *
 * ```js
 * const room = startRoom('hall', { x: 0, z: 0 });
 * furnishRoom(room, 'diningHall', { wide: 6, deep: 5, style: { wood: 0x5a4030 } });
 * ```
 *
 * @level place
 * @need a room furnished by its use, in a style of my own: a study, a tavern, an office, a class, a waiting room, a canteen, a large kitchen, a laboratory, a shop of a mall
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { kindOf } from '../../runtime/kinds/kinds.js';
import { flamesOf } from '../props/craft.js';
import { roomOf } from '../props/spread.js';
import { THINGS, styled } from '../props/thing-kinds.js';
import { furnish } from './furnish.js';
import { ATELIER_USES } from './atelier-uses.js';
import { DWELLING_USES } from './dwelling-uses.js';
import { GATHERING_USES } from './gathering-uses.js';
import { MALL_USES } from './mall-uses.js';
import { PREMISES_USES } from './premises-uses.js';
import { RESEARCH } from './research-uses.js';
import { WORKPLACES } from './workplace-uses.js';

/**
 * @typedef {object} Placed
 * @property {string} thing What stands there: a thing's name.
 * @property {'back' | 'left' | 'right' | 'front' | string[]} [against] The wall it stands with its back to, or a list of them of which it takes the first that has a free
 *   place; without one it stands out in the room.
 * @property {number} [along=0.5] Where along that wall, 0 to 1 from the left as one faces it; or `[across, down]` in the room, likewise.
 * @property {number} [yaw=0] Its turn, out in the room.
 * @property {number} [off=0.03] Metres it stands off the wall.
 * @property {number} [up=0] Metres over the floor. Set this to zero for shelves that must follow the actual wall even in a bay.
 * @property {number} [next] It stands in one line with the thing told before it, at the right of it as one faces them, so many metres on: 0 is side by side. It then needs no `against`.
 * @property {object} [told] What this one alone is told, beside the style: `{ wide: 3 }`.
 * @property {object} [underSill] What it is told beside that where only a place before a window is left and it is higher than the sill, `{ high: 0.95, shelves: 3 }`: low shelves under the windows, tall ones between them. Without it, it is left out there.
 * @property {string | [string, object]} [seats] What people sit on at it, and what that alone is told, `['chair', { wood: 0x222222 }]`: chairs along its free sides.
 * @property {number} [sides=4] At how many of its sides: 1 its front, 2 the long ones, 4 all.
 * @property {number} [tuck=-0.12] How many metres the fronts of its seats are pushed in under it; less than 0, how far they are pulled out. A deep armchair needs some for whoever eats in it.
 * @property {number} [many] At most how many on one side.
 * @property {Array<[string, number, number, object?, number?]>} [bears] What stands on its top: a thing, how far from the middle, as shares of its half breadth and depth, what it alone is told, and its own share in place of `laid`.
 * @property {number} [laid=1] In what share of them, where there are many, each thing of `bears` stands: 0.3, a meal at every third place.
 * @property {{ many: number, of: Array<[string, object?]> }} [left] What people have left on its top, by chance: `many` on one table in the mean, 0 to 4, each one `of` these things with what it alone is told. No two tables have the same.
 * @property {{ many: number, of: Array<[string, object?]>, before?: boolean }} [down] What people have put down on the floor by its seats, or by the thing itself where it has none: bags, a ball. `many` by one of them in the mean, 0 to 1 for each seat.
 *   `before: true` puts it before the front of a thing without seats and not beside it: shoes by a bed that lies along a wall.
 * @property {number} [askew=0] How its seats were left, 0 to 1: at 0 as if set out this morning, at 1 each turned and pushed back by its own chance; of a thing without seats, how it was left itself.
 * @property {boolean} [anyway] Of what hangs on a wall: where there is no wall between its windows it hangs before one, as the board of a class does, and is not left out. Where the room goes on and there is
 *   no wall at all it never hangs.
 * @property {boolean} [once] A room has it only once: it stands in the largest box of a room with a bay, not in the bay too (`isBay`), as a class has one board and one teacher's desk. If it hangs
 *   and its box has no wall there, it hangs on the wall behind the bay.
 * @property {boolean} [closes] It is meant to stand in the open side it is `against`, looking out, as the counter one buys at from the walk: the way in that is else kept free there is its own. What is told `up`
 *   and `flat` too hangs over it, as a menu does. Leave a gap beside it for whoever serves.
 * @property {boolean} [flat] It lies on the floor, under what stands there.
 * @property {number[]} [rows] As many of them, `[across, down]`, in rows over the middle of the room, all turned the same way; those that find no room are left out.
 * @property {number} [aisle=0.7] Metres from one row to the next; `beside`, metres between two side by side.
 * @property {number} [beside=0.12]
 * @property {number} [way=0] Of many in `rows`, the metres kept free along their right, for whoever goes to the rows behind; without it they may reach from wall to wall.
 * @property {number} [strewn=0] Of many in `rows`, how far each has been moved out of its line and turned, 0 to 1.
 * @property {number} [joined=0] Of many in `rows`, in what share of the pairs beside each other the second is pushed up to the first, for more to sit together.
 * @property {number} [fewer=0] What share of its seats somebody has carried off.
 * @property {number} [every] Of what is `against` a wall, the metres after which it comes again, all along it; where a door is in the way it is left out. `against: 'long'` is the two longer walls, as a corridor's.
 * @property {Array<Placed>} [of] Of such a row, what comes in turn, each a row of its own: a picture, a board, a bench.
 * @property {number} [least=0] It is only there where the room is at least so many square metres.
 * @property {number} [share=1] In what share of the rooms it stands at all, each room by its own chance (`seed`): 0.6, a coat rail in three offices out of five. So that one use makes many rooms of
 *   one kind and no two alike. What is told `next` after one left out stands in line with the one before that.
 * @property {number} [drift=0] How far its place `along` moves from room to room, to either side, as a share of the wall or of the room.
 * @property {boolean} [needed] Without it the room is not what its use says, as a washroom without a closet: where its own place is taken it goes elsewhere in the room, as the first thing told of any
 *   use does, and where it finds none at all `furnishRoom` names it in `missing`.
 */

const SETTING = [
  ['candlestick', 0, 0],
  ['jug', 0.3, -0.25],
  ['loaf', -0.35, 0.1],
  ['cup', 0.6, 0.5],
  ['cup', -0.62, -0.5],
  ['bowl', -0.66, 0.5],
  ['dish', 0.62, -0.45],
];

/**
 * The engine's uses, those of today from workplace-uses.js, premises-uses.js, gathering-uses.js, atelier-uses.js, mall-uses.js, research-uses.js and dwelling-uses.js. What does
 * not fit is left out, so what matters most comes first.
 * @type {Object<string, Placed[]>}
 */
export const ROOM_USES = {
  ...WORKPLACES,
  ...RESEARCH,
  ...DWELLING_USES,
  ...GATHERING_USES,
  ...ATELIER_USES,
  ...PREMISES_USES,
  ...MALL_USES,
  study: [
    {
      thing: 'desk',
      against: 'right',
      along: 0.5,
      seats: 'chair',
      sides: 1,
      many: 1,
      bears: [
        ['openBook', 0, 0.1],
        ['candlestick', -0.7, -0.4],
        ['inkwell', 0.45, -0.2],
        ['papers', 0.7, 0.2],
      ],
    },
    { thing: 'bookcase', against: 'back', along: 0.3 },
    { thing: 'scrollRack', against: 'back', along: 0.75 },
    { thing: 'rug', along: [0.5, 0.5], flat: true },
    { thing: 'armchair', against: 'left', along: 0.75, off: 0.3 },
    { thing: 'chest', against: 'left', along: 0.25 },
    { thing: 'bookcase', against: 'left', along: 0.5, least: 24 },
  ],
  bedchamber: [
    { thing: 'bed', against: 'back', along: 0.5 },
    { thing: 'rug', along: [0.5, 0.72], flat: true },
    { thing: 'stool', against: 'back', along: 0.22, bears: [['candlestick', 0, 0]] },
    { thing: 'chest', against: 'left', along: 0.6 },
    { thing: 'cupboard', against: 'right', along: 0.5 },
    { thing: 'chair', against: 'left', along: 0.9, off: 0.1 },
    { thing: 'stool', against: 'right', along: 0.92, bears: [['basin', 0, 0]] },
  ],
  diningHall: [
    { thing: 'trestleTable', along: [0.5, 0.5], yaw: Math.PI / 2, seats: 'bench', sides: 2, bears: SETTING },
    { thing: 'cupboard', against: 'back', along: 0.5 },
    { thing: 'pantry', against: 'left', along: 0.5 },
    { thing: 'settle', against: 'right', along: 0.5, off: 0.13 },
    { thing: 'barrel', against: 'back', along: 0.06 },
  ],
  tavern: [
    {
      thing: 'roundTable',
      along: [0.28, 0.35],
      seats: 'stool',
      bears: [
        ['tankard', 0.4, 0.2],
        ['tankard', -0.4, 0.1],
        ['jug', 0, -0.4],
        ['candle', 0, 0.1],
      ],
    },
    { thing: 'table', along: [0.72, 0.62], seats: 'chair', bears: SETTING },
    { thing: 'bottleRack', against: 'back', along: 0.5 },
    { thing: 'barrel', against: 'back', along: 0.08 },
    { thing: 'barrel', against: 'back', along: 0.2 },
    { thing: 'settle', against: 'left', along: 0.8, off: 0.13 },
    {
      thing: 'roundTable',
      along: [0.28, 0.75],
      seats: 'stool',
      bears: [
        ['tankard', 0.3, 0.3],
        ['candle', 0, 0],
      ],
      least: 30,
    },
  ],
  store: [
    { thing: 'pantry', against: 'back', along: 0.3 },
    { thing: 'pantry', against: 'back', along: 0.75 },
    { thing: 'barrel', against: 'left', along: 0.2 },
    { thing: 'barrel', against: 'left', along: 0.36 },
    { thing: 'crate', against: 'right', along: 0.3 },
    { thing: 'crate', against: 'right', along: 0.55 },
    { thing: 'amphora', against: 'left', along: 0.6 },
    { thing: 'basket', against: 'right', along: 0.8 },
    { thing: 'chest', against: 'left', along: 0.85 },
  ],
  barracks: [
    { thing: 'bunk', against: 'back', along: 0.04 },
    { thing: 'bunk', against: 'back', along: 0.96 },
    { thing: 'bunk', against: 'back', along: 0.5, least: 26 },
    {
      thing: 'table',
      along: [0.5, 0.72],
      seats: 'bench',
      sides: 2,
      bears: [
        ['candlestick', 0, 0],
        ['tankard', 0.4, 0.3],
        ['bowl', -0.4, -0.2],
      ],
    },
    { thing: 'chest', against: 'left', along: 0.85 },
    { thing: 'chest', against: 'right', along: 0.15 },
  ],
};

const BACKS = { back: 0, left: Math.PI / 2, front: Math.PI, right: -Math.PI / 2 }, // which way one looks, with one's back to it
  STEP = 0.1, // metres a thing is moved along its wall until it finds room
  GAP = 0.04, // metres between two things
  WRITES = 1.1, // metres of floor before a board, for whoever writes on it
  OFF = 0.03, // metres before its wall a thing stands or hangs, where nothing is told
  CORNERS = [
    [-1, -1],
    [1, 1],
    [-1, 1],
    [1, -1],
  ], // prettier-ignore of a table, in the order they are taken: where who sits at it leaves a thing
  PULLED_OUT = 0.12, // metres from a table's edge to the front of its chairs
  FLAT = 0.05, // metres: what is lower lies flat, as papers and books do
  OVER_FLAT = 0.01, // metres that such a thing is high, if it does not say
  CLEAR_OF = 0.0015, // metres between it and what is laid on it
  CLEAR = 0.75, // metres kept free round each door
  NEAR = 40, // places tried for one of many, where the others are out of line
  ELSEWHERE = [0.5, 0.35, 0.65, 0.2, 0.8, 0.08, 0.92], // the places tried for what a room is for, where its own is taken
  STRAYS = [0.3, 0.35]; // metres, and radians, the most that one of many is moved out of its line and turned

// The floor a thing takes when it stands turned: only quarter turns are laid out exactly, others by the square about them.
function footprint({ x, z, yaw, wide, deep, back }) {
  const [cos, sin] = [Math.abs(Math.cos(yaw)), Math.abs(Math.sin(yaw))],
    ahead = deep / 2 - behind({ deep, back }); // from its joint to the middle of its floor
  return {
    x: x + Math.sin(yaw) * ahead,
    z: z + Math.cos(yaw) * ahead,
    hx: (wide * cos + deep * sin) / 2,
    hz: (wide * sin + deep * cos) / 2,
  };
}
const meet = (a, b) => Math.abs(a.x - b.x) < a.hx + b.hx + GAP && Math.abs(a.z - b.z) < a.hz + b.hz + GAP;

// Where the seats at a table stand, in its own frame: `[x, z, yaw]`.
function seatsAt({ wide, deep }, seat, { sides = 4, many: most = Infinity, tuck = -PULLED_OUT }) {
  const places = [],
    row = (long, off, place) => {
      const many = Math.min(most, Math.max(1, Math.floor((long + 0.1) / Math.max(0.62, seat.wide + 0.08))));
      for (let i = 0; i < many; i++) places.push(place((i + 0.5 - many / 2) * (long / many), off / 2 + seat.deep - behind(seat) - tuck));
    };
  row(wide, deep, (u, out) => [u, out, Math.PI]);
  if (sides > 1) row(wide, deep, (u, out) => [u, -out, 0]);
  if (sides > 2) row(deep, wide, (u, out) => [out, u, -Math.PI / 2]);
  if (sides > 3) row(deep, wide, (u, out) => [-out, u, Math.PI / 2]);
  return places;
}

/**
 * A use with some of its things told otherwise, as a laboratory with white tops on its benches.
 *
 * ```js
 * const chemistry = usesTold(ROOM_USES.laboratory, { labIsland: { top: { color: 0xe6e6e2 } }, labBench: { top: { color: 0xe6e6e2 } } });
 * ```
 *
 * @param {string | Placed[]} use One of `ROOM_USES`, or a list like them.
 * @param {Object<string, object>} told By a thing's name, what each of that name is told beside what the use tells it.
 * @returns {Placed[]} A new list; the one given is as it was.
 */
export const usesTold = (use, told) =>
  (typeof use === 'string' ? ROOM_USES[use] : use).map(row =>
    told[row.thing] ? { ...row, told: { ...row.told, ...told[row.thing] } } : row,
  );

// What was left on a table's top: things at its corners, in the frame of the top, as `furnish` takes them.
function* leftOn(top, { many, of }, chance) {
  const first = Math.floor(chance() * CORNERS.length);
  for (let i = 0; i < CORNERS.length; i++) {
    if (chance() > many / CORNERS.length) continue;
    const [u, v] = CORNERS[(first + i) % CORNERS.length],
      [thing, told] = of[Math.floor(chance() * of.length)],
      far = 0.36 + 0.14 * chance();
    yield [
      thing,
      { on: top, x: (u * far * top.wide) / 2, z: (v * far * top.deep) / 2, yaw: (chance() - 0.5) * 1.2 + (v > 0 ? 0 : Math.PI) },
      told,
    ];
  }
}

/**
 * Furnishes a rectangular room by its use. What finds no room, or would stand in a doorway, is left out.
 *
 * @param {object} room The room, as `startRoom` gives it.
 * @param {string | Placed[]} use One of `ROOM_USES`, or a list of your own.
 * @param {object} options
 * @param {number} options.wide Metres between its walls along x; `deep` likewise along z.
 * @param {number} options.deep
 * @param {number} [options.x=0] Its middle in the room's frame; `z` likewise, `y` its floor.
 * @param {number} [options.y=0]
 * @param {number} [options.z=0]
 * @param {Array<[number, number]>} [options.doors] The middle of each doorway, `[x, z]` in the room's frame.
 * @param {object} [options.style] What all its things are told, `{ wood: 0x3a2a20, wear: 0.8 }`, and what one kind is, by its name.
 * @param {number} [options.seed=1]
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.list] The world's own list of kinds.
 * @param {{ x: number, z: number, hx: number, hz: number, isOpen?: boolean }[]} [options.taken] What else is to be left free, as a stair: its middle in the room's frame and its half sizes. `isOpen`: the way in over an open side, which a thing that `closes` it may take.
 * @param {{ x: number, z: number, hx: number, hz: number, under: number }[]} [options.low] Where only what is lower than `under` metres may stand, as before a window.
 * @param {{ x: number, z: number, hx: number, hz: number, y0: number, y1: number, on?: number }[]} [options.openings] Where its walls are none: windows, glass, what is open; boxes a hand deep in the
 *   room's frame, between heights over its floor. What hangs on a wall (`against` with `up`) keeps clear of them, further along the wall, or is left out. With `y1: Infinity` the room goes on there, to a wall `on` metres
 *   further if it is told.
 * @param {(place: { x: number, z: number, yaw: number }, size: { gap: number, wide: number, orGlass?: boolean }) => object | null} [options.onWall] Where the wall behind such a place truly is, in the room's
 *   frame, for a room that is no plain box (`wallsBehind`, geometry/premises/walls-behind.js); null where there is none, and nothing hangs.
 * @param {boolean} [options.isBay=false] It is only a bay of a room, beside its largest box: what a room has `once` is left out.
 * @returns {{ placed: Array<{ thing: string, x: number, z: number, yaw: number, joints: object }>, flames: number[][], beyond: object[], missing: string[] }} What stands where,
 *   where in the world a flame burns, `[x, y, z]`, for the page's lamps; and `beyond`, what a bay is to leave free (its `taken`): the places before what hangs on the wall behind it; and `missing`, what the use needs (`needed`) and found no place here.
 */
export function furnishRoom(room, use, options) {
  const steps = furnishingSteps(room, use, options);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

/**
 * The same, a thing at a time, for one who builds while a page runs.
 *
 * @param {object} room
 * @param {string | Placed[]} use
 * @param {object} options As `furnishRoom` takes them.
 * @yields {void} After each thing with its seats.
 * @returns {Generator<void, { placed: object[], flames: number[][], beyond: object[], missing: string[] }>} At its end what `furnishRoom` returns.
 */
export function* furnishingSteps(room, use, options) {
  const {
    wide,
    deep,
    x = 0,
    y = 0,
    z = 0,
    doors = [],
    taken: kept = [],
    low = [],
    openings = [],
    onWall,
    style = {},
    seed = 1,
    isBay = false,
    list,
  } = options;
  const rows = typeof use === 'string' ? ROOM_USES[use] : use;
  if (!rows) throw new Error(`There is no use "${use}". There are ${Object.keys(ROOM_USES).join(', ')}.`);
  const taken = [
      ...doors.map(([doorX, doorZ]) => ({ x: doorX - x, z: doorZ - z, hx: CLEAR, hz: CLEAR })),
      ...kept.map(each => ({ ...each, x: each.x - x, z: each.z - z })),
    ],
    lower = low.map(each => ({ ...each, x: each.x - x, z: each.z - z })),
    holes = openings.map(each => ({ ...each, x: each.x - x, z: each.z - z })),
    noWall = holes.filter(({ y1 }) => y1 === Infinity), // where the room goes on
    placed = [],
    missing = [],
    beyond = [], // what is taken outside of it, before the wall behind its bay
    hung = [], // what lies flat on its walls, from how high to how high
    sizeOf = (thing, told) => roomOf(kindOf('thing', thing, { builtIn: THINGS, list }), { ...styled(thing, style, list), ...told }),
    within = ({ x: u, z: v, hx, hz }) => Math.abs(u) + hx <= wide / 2 + 0.001 && Math.abs(v) + hz <= deep / 2 + 0.001,
    free = (areas, but, { isBeyond = false, closes = false } = {}) =>
      areas.every(
        area => (isBeyond || within(area)) && !taken.some(other => other !== but && !(closes && other.isOpen) && meet(area, other)),
      ),
    stand = (thing, place, more, own = seed + stood++ * 131) => {
      const joints = furnish(room, thing, { seed: own, ...styled(thing, style, list, own), ...place, ...more }, list);
      placed.push({ thing, x: place.x, z: place.z, yaw: place.yaw ?? 0, joints });
      return joints;
    };
  let stood = 0; // how many things the room was given, those that found no place among them
  const inRoom = (place, up = 0) => ({ x: x + place.x, y: y + up, z: z + place.z, yaw: place.yaw });
  const laidOn = (place, size) => {
    const at = onWall({ x: x + place.x, z: z + place.z, yaw: place.yaw }, size);
    return at && { x: at.x - x, z: at.z - z, yaw: at.yaw };
  };
  const later = []; // what lies on the floor finds its place when all the rest stands
  const chance = mulberry32(seed * 7919 + 3);
  // The same place on the wall further on, where the room goes on past its side; none where that wall is not level behind all of it.
  const onWallBehind = (place, size) => {
    const area = footprint({ ...place, ...size }),
      [along, half] = Math.abs(Math.cos(place.yaw)) > 0.5 ? ['x', 'hx'] : ['z', 'hz'],
      gap = noWall.find(
        each => each.on < Infinity && meet(area, each) && each[half] - Math.abs(area[along] - each[along]) >= area[half] + GAP,
      );
    return gap ? [{ ...place, x: place.x - Math.sin(place.yaw) * gap.on, z: place.z - Math.cos(place.yaw) * gap.on, isBeyond: true }] : [];
  };
  // What hangs with the floor whoever writes on it stands on, as `taken` is told.
  const before = (place, size) => {
    const area = footprint({ ...place, ...size, deep: size.deep + WRITES, back: behind(size) });
    return { ...area, x: area.x + x, z: area.z + z };
  };
  let last = null; // what was put down last on the floor, for the next in its line
  const put = (row, spots) => {
    const size = sizeOf(row.thing, row.told),
      [seatOf, seatTold] = [row.seats ?? []].flat(),
      seat = seatOf && sizeOf(seatOf, seatTold),
      seats = seat ? seatsAt(size, seat, row) : [],
      isNext = row.next !== undefined,
      wished = spots ?? (isNext ? (last ? [inLine(last, size, row.next)] : []) : placeIn(row, size, wide, deep)),
      hangs = row.against && row.up !== undefined && !row.closes,
      isClear = (place, holes) =>
        !holes.some(({ y0, y1, ...hole }) => y0 < row.up + size.high && y1 > row.up && meet(footprint({ ...place, ...size }), hole)),
      walled =
        hangs && onWall
          ? wished
              .map(place => laidOn(place, { gap: behind(size) + (row.off ?? OFF), wide: size.wide, orGlass: row.anyway }))
              .filter(Boolean)
          : hangs && noWall.length
            ? [...wished.filter(place => isClear(place, noWall)), ...(row.once ? wished.flatMap(place => onWallBehind(place, size)) : [])]
            : wished,
      bare = hangs && holes.length ? walled.filter(place => isClear(place, holes)) : walled,
      at = (row.anyway && bare !== walled ? [...bare, ...walled] : bare).find(place => {
        const areas = [footprint({ ...place, ...size }), ...seats.map(each => footprint({ ...beside(place, each), ...seat }))];
        if (row.flat) {
          // what lies flat on a wall takes no floor, but its piece of the wall
          const [low, high] = [row.up ?? 0, (row.up ?? 0) + size.high];
          if ((!onWall && !within(areas[0])) || hung.some(each => each.low < high && low < each.high && meet(areas[0], each.area)))
            return false;
          hung.push({ area: areas[0], low, high });
          return true;
        }
        if (!free(areas, isNext ? last.area : null, { isBeyond: place.isBeyond || (hangs && onWall), closes: row.closes })) return false;
        if ((row.up ?? 0) === 0 && lower.some(each => size.high > each.under && meet(areas[0], each))) return false;
        taken.push(...areas);
        if (place.isBeyond || (row.once && hangs && onWall && !within(areas[0]))) beyond.push(before(place, size));
        last = { ...place, ...size, area: areas[0] };
        return true;
      });
    if (!at) return row.underSill && lower.length ? put({ ...row, told: { ...row.told, ...row.underSill }, underSill: null }, spots) : null;
    const isLeft = row.askew && !seats.length, // a chair by itself, as whoever sat there got up
      joints = stand(row.thing, inRoom(isLeft ? { ...at, yaw: (at.yaw ?? 0) + (chance() - 0.5) * 0.7 * row.askew } : at, row.up), row.told),
      top = Object.values(joints)
        .flat()
        .map(joint => joint.top)
        .filter(each => each?.wide)
        .reduce((most, each) => (most && most.wide > each.wide ? most : each), null); // the desk's, and not that of the drawers under it
    const own = mulberry32(seed * 977 + stood * 131), // its own, so that what one table has changes no other
      askew = row.askew ?? 0;
    for (const [u, v, turn] of seats) {
      if (row.fewer && own() < row.fewer) continue;
      const [pushed, turned] = [own() * 0.1 * askew, (own() - 0.5) * 1.1 * askew],
        drawn = [u - Math.sin(turn) * pushed, v - Math.cos(turn) * pushed, turn + turned];
      stand(seatOf, inRoom(beside(at, drawn)), seatTold);
      if (row.down) later.push(() => putDown(at, [u, v, turn], seat, row.down, own));
    }
    if (row.down && !seats.length) later.push(() => (row.down.before ? putBefore : putDown)(at, [0, 0, 0], size, row.down, own));
    if (!top) return at;
    const lying = [], // what is on it: its floor, and how high something lies that is laid on it; Infinity for what bears nothing
      lay = (thing, place, told) => {
        const { high, ...size } = sizeOf(thing, told),
          area = footprint({ ...place, ...size }),
          y = Math.max(0, ...lying.filter(each => each.over < Infinity && meet(area, each.area)).map(({ over }) => over)),
          joints = stand(thing, { ...place, y }, told),
          up = joints.top?.at && joints.top.at.elements[13] - top.at.elements[13];
        lying.push({ area, over: high >= FLAT ? Infinity : (up < FLAT ? up : y + OVER_FLAT) + CLEAR_OF });
      };
    for (const [thing, u, v, told, share = row.laid] of row.bears ?? []) {
      if (share !== undefined && chance() >= share) continue;
      lay(thing, { on: top, x: (u * top.wide) / 2, z: (v * top.deep) / 2, yaw: u - v }, told);
    }
    if (row.left)
      for (const [thing, place, told] of leftOn(top, row.left, own)) {
        // where a lamp or a screen stands, it was left in another corner
        const isIn = spot => {
            const area = footprint({ ...spot, ...sizeOf(thing, told) });
            return lying.some(({ over, area: its }) => over === Infinity && meet(area, its));
          },
          spot = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => ({ ...place, x: place.x * a, z: place.z * b })).find(each => !isIn(each)); // prettier-ignore
        if (spot) lay(thing, spot, told);
        else stood++;
      }
    return at;
  };
  // By one side of a seat, never out of the room or in what is there.
  function putDown(at, [u, v, turn], { wide: broad }, { many, of }, chance) {
    const [is, which, side, back, yaw] = Array.from({ length: 5 }, chance);
    if (is > many) return;
    const [thing, told] = of[Math.floor(which * of.length)],
      size = sizeOf(thing, told),
      skew = (yaw - 0.5) * 0.9,
      out = (broad + size.wide * Math.cos(skew) + size.deep * Math.abs(Math.sin(skew))) / 2 + GAP * 1.5,
      ahead = -0.25 * back;
    for (const by of side < 0.5 ? [-out, out] : [out, -out]) {
      const place = beside(at, [
          u + Math.cos(turn) * by + Math.sin(turn) * ahead,
          v - Math.sin(turn) * by + Math.cos(turn) * ahead,
          turn + skew,
        ]),
        area = footprint({ ...place, ...size });
      if (!free([area])) continue;
      taken.push(area);
      stand(thing, inRoom(place), told);
      return;
    }
  }
  // Before a thing's front, somewhere along it.
  function putBefore(at, _, before, { many, of }, chance) {
    const [is, which, share, yaw] = Array.from({ length: 4 }, chance);
    if (is > many) return;
    const [thing, told] = of[Math.floor(which * of.length)],
      size = sizeOf(thing, told),
      front = before.deep - behind(before) + GAP * 1.5,
      skew = (yaw - 0.5) * 0.3;
    // its own front to it, or along it where the way there is narrow
    for (const isAlong of [false, true])
      for (const part of [share, 1 - share, 0.5, 0.05, 0.95]) {
        const place = beside(at, [
            (part - 0.5) * (before.wide - size.wide),
            front + (isAlong ? size.wide : size.deep) / 2,
            skew + (isAlong ? Math.PI / 2 : 0),
          ]),
          area = footprint({ ...place, ...size });
        if (!free([area])) continue;
        taken.push(area);
        stand(thing, inRoom(place), told);
        return;
      }
  }
  // What a room is for stands somewhere in it, though a door or a corner has its place: further along its wall, at another wall, or anywhere on the floor.
  const elsewhere = ({ next: _next, ...row }) =>
    row.against
      ? [row.against, 'back', 'left', 'right', 'front'].flat().flatMap(against => ELSEWHERE.map(along => ({ ...row, against, along })))
      : ELSEWHERE.flatMap(down => ELSEWHERE.map(across => ({ ...row, along: [across, down] })));
  const ofThisRoom = ({ share = 1, drift = 0, ...row }, index) => {
    const own = mulberry32(seed * 4481 + index * 97), // its own, so that the rows after it stay as they are
      isThere = own() < share,
      moved = at => Math.min(1, Math.max(0, at + (own() - 0.5) * 2 * drift));
    if (!isThere) return [];
    const isFirst = index === 0 && !isBay && row.up === undefined && row.next === undefined; // what hangs is left out where no wall is for it, and what stands in a line where there is none
    return [{ ...row, isFirst, ...(drift && { along: Array.isArray(row.along) ? row.along.map(moved) : moved(row.along ?? 0.5) }) }];
  };
  for (const row of rows.flatMap(ofThisRoom)) {
    if (wide * deep < (row.least ?? 0) || (isBay && row.once)) continue;
    if (row.rows) {
      const size = sizeOf(row.thing, row.told),
        [seatOf, seatTold] = [row.seats ?? []].flat(),
        seat = seatOf && sizeOf(seatOf, seatTold),
        areas = [
          { x: 0, z: 0, yaw: 0, ...size },
          ...(seat ? seatsAt(size, seat, row) : []).map(([x, z, yaw]) => ({ x, z, yaw, ...seat })),
        ].map(footprint);
      const moved = mulberry32(seed * 6151 + placed.length),
        { strewn = 0, joined = 0 } = row;
      let left = null, // the one at its left, while that stands alone
        many = 0;
      for (const { along, column } of rowsIn(row, size, areas, wide, deep)) {
        const near = placeIn({ ...row, along }, size, wide, deep).slice(0, strewn ? NEAR : 1), // the next may have been moved into its place
          [spot] = near,
          [aside, back, turn, pairs] = Array.from({ length: 4 }, moved),
          strayed = {
            x: spot.x + (aside - 0.5) * 2 * STRAYS[0] * strewn,
            z: spot.z + (back - 0.5) * 2 * STRAYS[0] * strewn,
            yaw: spot.yaw + (turn - 0.5) * 2 * STRAYS[1] * strewn,
          },
          isPushed = column > 0 && left && pairs < joined,
          at = put(row, [...(isPushed ? [beside(left, [size.wide + GAP * 1.01, 0, 0])] : []), ...(strewn ? [strayed] : []), ...near]);
        left = isPushed ? null : at;
        if (at) many++;
        yield;
      }
      if (!many && row.needed) missing.push(row.thing);
      continue;
    }
    if (row.every) {
      for (const { each, spots } of inTurn(row, wide, deep, sizeOf)) {
        put(each, spots);
        yield;
      }
      continue;
    }
    if (!put(row) && (row.isFirst || row.needed) && !elsewhere(row).some(place => put(place))) missing.push(row.thing);
    yield;
  }
  for (const lay of later) lay();
  return { placed, flames: placed.flatMap(({ joints }) => flamesOf(joints)), beyond, missing };
}

// Where the many of one row stand, as `along` says it: in ranks over the middle of the room, no more than go into it with their seats (`areas`), and none so close
// to the next that their seats meet.
function rowsIn(
  { rows: [across, down], yaw = 0, aisle = 0.7, beside: gap = 0.12, way = 0, along: [u, v] = [0.5, 0.5] },
  size,
  areas,
  wide,
  deep,
) {
  const { hx, hz } = footprint({ x: 0, z: 0, yaw, ...size }),
    isTurned = Math.abs(Math.sin(yaw)) > 0.7, // they stand side by side along their own breadth, and one row behind another along their depth
    reach = side => 2 * Math.max(...areas.map(area => Math.abs(area[side[0]]) + area[side[1]])),
    [alongX, alongZ] = [reach(['x', 'hx']), reach(['z', 'hz'])],
    [allX, allZ] = isTurned ? [alongZ, alongX] : [alongX, alongZ],
    [stepX, stepZ] = [
      Math.max(hx * 2 + (isTurned ? aisle : gap), allX + GAP * 1.01),
      Math.max(hz * 2 + (isTurned ? gap : aisle), allZ + GAP * 1.01),
    ],
    many = (asked, step, half, room) => Math.max(1, Math.min(asked, 1 + Math.floor((room - half) / step + 1e-6))),
    [columns, ranks] = [many(across, stepX, allX, wide - way), many(down, stepZ, allZ, deep)],
    share = (i, count, step, half, room, middle) => (room > half * 2 ? middle + ((i - (count - 1) / 2) * step) / (room - half * 2) : 0.5);
  return Array.from({ length: ranks * columns }, (_, i) => ({
    along: [
      share(i % columns, columns, stepX, hx, wide, u) - (wide > hx * 2 ? way / 2 / (wide - hx * 2) : 0),
      share(Math.floor(i / columns), ranks, stepZ, hz, deep, v),
    ],
    column: i % columns,
  }));
}

// What comes again and again along a wall, or along the two longer ones: each with the places near its own at which it may stand.
function inTurn({ against, every, of, ...row }, wide, deep, sizeOf) {
  const walls = against !== 'long' ? [against] : wide > deep ? ['back', 'front'] : ['left', 'right'];
  return walls.flatMap((wall, side) => {
    const long = wall === 'back' || wall === 'front' ? wide : deep,
      many = Math.max(1, Math.floor(long / every));
    return Array.from({ length: many }, (_, i) => {
      const each = { ...row, ...(of ? of[(i + side * 2) % of.length] : {}), against: wall },
        size = sizeOf(each.thing, each.told),
        along = long > size.wide ? 0.5 + ((i + 0.5 - many / 2) * every) / (long - size.wide) : 0.5;
      return { each, spots: placeIn({ ...each, along }, size, wide, deep).slice(0, 2 * Math.floor(every / STEP / 3) + 1) };
    });
  });
}

// The places a row may stand at, the one it asks for first and then ever further from it: along its wall, or about the room.
function placeIn(row, size, wide, deep) {
  const { against, along = 0.5, yaw = 0, off = OFF } = row;
  if (Array.isArray(against)) return against.flatMap(wall => placeIn({ ...row, against: wall }, size, wide, deep));
  if (!against) {
    const [across, down] = Array.isArray(along) ? along : [along, 0.5],
      { hx, hz } = footprint({ x: 0, z: 0, yaw, ...size }),
      steps = Array.from({ length: 13 }, (_, i) => (i - 6) * STEP * 2);
    return steps
      .flatMap(east => steps.map(south => [east, south]))
      .sort((a, b) => Math.hypot(...a) - Math.hypot(...b))
      .map(([east, south]) => ({ x: (across - 0.5) * (wide - hx * 2) + east, z: (down - 0.5) * (deep - hz * 2) + south, yaw }));
  }
  // what closes an open side turns its back to the room
  const turn = BACKS[against] + (row.closes ? Math.PI : 0),
    long = against === 'back' || against === 'front' ? wide : deep,
    out = (against === 'back' || against === 'front' ? deep : wide) / 2 - (row.closes ? size.deep - behind(size) : behind(size)) - off,
    side = row.closes ? -1 : 1, // which way its own back lies
    most = (long - size.wide) / 2,
    wished = (along - 0.5) * 2 * most,
    [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  if (most < 0) return [];
  const slides = [wished];
  for (let step = STEP; step <= most * 2; step += STEP) slides.push(wished + step, wished - step);
  return slides.filter(u => Math.abs(u) <= most).map(u => ({ x: u * cos - side * out * sin, z: -u * sin - side * out * cos, yaw: turn }));
}

// A place in the frame of a thing that stands turned.
const beside = ({ x, z, yaw }, [u, v, turn]) => ({
  x: x + u * Math.cos(yaw) + v * Math.sin(yaw),
  z: z - u * Math.sin(yaw) + v * Math.cos(yaw),
  yaw: yaw + turn,
});
// The place in line with `last`, at its right as one faces it, their backs level.
const behind = ({ deep, back = deep / 2 }) => back,
  inLine = (last, size, gap) => beside(last, [(last.wide + size.wide) / 2 + gap, behind(size) - behind(last), 0]);
