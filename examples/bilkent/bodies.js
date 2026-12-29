/**
 * A building of `data/houses.js` as a plan of its outside alone: its true outline and storeys behind windows of its kind, with closed doors.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { HOUSES } from './data/houses.js';
import { bareLand } from './levels.js';
import { entrances } from './life/entrances.js';

const FOOT = 5, // metres its walls go down under its lowest floor: the campus lies on a slope
  LOW = 0.6; // where on a slope a floor lies that nobody has told, between the lowest corner of the house and the highest

const DARK = 0x3a4148,
  STONE = { surface: 'stone', colour: 0xa69c8c };

const WHITE = 0xe6e4de,
  // a faculty's window: its rooms behind their own blinds, a slab under it, and what the rain has washed off that
  WINDOW = { room: 'school', ledge: { out: 0.07, high: 0.05 }, stain: 0.55 },
  EAVE = { kind: 'parapet', high: 0.7, out: 0.12, surface: 'concrete', colour: 0xb8b2a6 };

/** The fronts of each kind of house, as `front` of a plan has them; `top` is what its last storey says otherwise. */
const LOOKS = {
  faculty: {
    windows: { ...WINDOW, every: 3.4, width: 1.3, group: 2, gap: 0.2, sill: 0.95, head: 2.75, panes: [1, 2], bar: 0.07, frame: DARK },
    base: { high: 0.6, out: 0.05, ...STONE },
    crown: EAVE,
  },
  offices: {
    windows: { band: true, sill: 0.95, head: 2.7, panes: [1, 1], bar: 0.06, frame: 0x8d9296, stain: 0.35, ledge: { colour: 0x9a9d9e } },
    base: { high: 0.8, out: 0.05, ...STONE },
    crown: { kind: 'parapet', high: 1, out: 0.1, surface: 'concrete', colour: 0xc2beb4 },
  },
  flats: {
    windows: {
      every: 3.6,
      width: 1.5,
      sill: 0.9,
      head: 2.3,
      panes: [2, 1],
      bar: 0.07,
      frame: 0xe4e2dc,
      room: 'home',
      ledge: {},
      stain: 0.4,
    },
    base: { high: 0.7, out: 0.05, ...STONE },
    crown: { kind: 'parapet', high: 0.4, out: 0.3, surface: 'concrete', colour: 0xd8d2c4 },
  },
  works: {
    windows: { every: 6, width: 4, sill: 1.7, head: 2.9, panes: [4, 1], bar: 0.06, frame: 0x70767a, stain: 0.5 },
    base: { high: 0.9, out: 0.05, surface: 'concrete', colour: 0x8c8c88 },
    crown: { kind: 'parapet', high: 0.8, out: 0.08, surface: 'metal', colour: 0x7d8488 },
  },
  // the economists': olive piers from the ground to the eave, pale spandrels between long windows, a top floor of narrow ones
  piers: {
    windows: {
      ...WINDOW,
      every: 4.8,
      width: 3.9,
      sill: 1,
      head: 2.75,
      panes: [4, 1],
      bar: 0.06,
      frame: 0x35332d,
      under: { surface: 'panel', colour: 0xc9c9c4 },
    },
    top: { windows: { every: 1.2, width: 0.55, sill: 0.7, head: 2.9, panes: [1, 1] } },
    piers: { every: 4.8, width: 0.6, out: 0.22, colour: 0x7d7461 },
    base: { high: 0.6, out: 0.05, ...STONE },
    crown: { kind: 'parapet', high: 0.8, out: 0.35, surface: 'concrete', colour: 0x5f584a },
  },
  // the jurists': a low floor of smooth stone in courses, over it tall windows by threes between flat grey piers
  colonnade: {
    windows: { ...WINDOW, every: 4.6, width: 0.85, group: 3, gap: 0.3, sill: 0.5, head: 2.95, panes: [1, 2], bar: 0.06, frame: 0x3b3936 },
    piers: { every: 4.6, width: 0.7, out: 0.16, colour: 0x9c958a, from: 1 },
    base: { high: 3.4, out: 0.08, surface: 'stone', colour: 0xcabfa9, wear: 0.3 },
    crown: EAVE,
  },
  // the scientists': white, square windows, an upright dark one now and then
  squares: {
    windows: { ...WINDOW, every: 2.8, width: 1.25, sill: 1.1, head: 2.35, panes: [2, 1], bar: 0.06, frame: 0x55585a, stain: 0.7 },
    base: { high: 0.7, out: 0.05, surface: 'stone', colour: 0xa9a59c },
    crown: EAVE,
  },
  // the lecture halls': cast walls with their stones showing, windows by fours
  fours: {
    wall: { surface: 'concrete', wear: 0.2 },
    windows: { ...WINDOW, every: 6.6, width: 0.95, group: 4, gap: 0.16, sill: 1.1, head: 2.7, panes: [1, 2], bar: 0.06, frame: 0x34383a },
    base: { high: 0.6, out: 0.05, ...STONE },
    crown: { kind: 'parapet', high: 0.8, out: 0.4, surface: 'concrete', colour: 0x625b4c },
  },
  threes: {
    windows: {
      ...WINDOW,
      every: 4.4,
      width: 1,
      group: 3,
      gap: 0.12,
      sill: 0.9,
      head: 2.6,
      panes: [1, 2],
      bar: 0.06,
      frame: 0x2f3234,
      stain: 0.7,
    },
    base: { high: 0.6, out: 0.05, ...STONE },
    crown: EAVE,
  },
  // big square panels with small windows by pairs
  panels: {
    wall: { surface: 'panel', wear: 0.2 },
    windows: { ...WINDOW, every: 3.6, width: 0.7, group: 2, gap: 0.5, sill: 1.1, head: 2.3, panes: [1, 1], frame: 0x4b4640, stain: 0.6 },
    piers: { every: 7.2, width: 1.8, out: 0.04, surface: 'panel', colour: 0xb39c7c },
    base: { high: 0.5, out: 0.05, surface: 'concrete', colour: 0x8f8a80 },
    crown: EAVE,
  },
  // clad laboratories with long windows framed white
  ribbons: {
    wall: { surface: 'panel', wear: 0.12 },
    windows: { ...WINDOW, band: true, every: 1.7, sill: 1, head: 2.6, panes: [1, 1], bar: 0.08, frame: WHITE, stain: 0.3 },
    base: { high: 0.8, out: 0.05, surface: 'stone', colour: 0xbdb19c },
    crown: EAVE,
  },
  // the nanotechnologists': red tiles between broad piers, every floor a thin ribbon under white slats
  tiles: {
    wall: { surface: 'brick', wear: 0.15 },
    windows: { ...WINDOW, band: true, every: 1.5, sill: 1.5, head: 2.75, panes: [1, 1], bar: 0.06, frame: 0x50545a, hood: { out: 0.5, high: 0.06, colour: WHITE }, stain: 0.2 }, // prettier-ignore
    piers: { every: 14, width: 1.5, out: 0.3, surface: 'panel', colour: 0xb0a898 },
    base: { high: 0.9, out: 0.08, surface: 'concrete', colour: 0x9b978e },
    crown: EAVE,
  },
  // the artists': blind blocks parted by slits of dark glass from floor to ceiling
  slits: {
    windows: {
      ...WINDOW,
      every: 3.7,
      width: 0.75,
      group: 2,
      gap: 0.55,
      sill: 0.15,
      head: 3.25,
      panes: [1, 3],
      bar: 0.05,
      frame: 0x33302b,
      stain: 0.35,
    },
    base: { high: 0.5, out: 0.05, ...STONE },
    crown: { kind: 'parapet', high: 0.6, out: 0.45, surface: 'concrete', colour: 0x7a6650 },
  },
};
const TILES = { kind: 'flat', surface: 'tiles', colour: 0xa9573c },
  FELT = { kind: 'flat', surface: 'gravel', colour: 0x97938a };

/**
 * @param {object} house A row of `HOUSES`. @param {number} [house.y] Its ground floor, metres, where that is known. @param {string} house.line Its outline.
 * @param {(x: number, z: number) => number} groundAt The land.
 * @returns {number} The ground floor: its own, or by the land under its corners.
 */
export function floorOf({ y, line }, groundAt) {
  if (y !== undefined) return y;
  const heights = readMapLine(line).map(([x, z]) => groundAt(x, z)),
    [low, high] = [Math.min(...heights), Math.max(...heights)];
  return low + (high - low) * LOW;
}

// A coat in the sun of a picture: lighter than the stone it was matched to, and a little warmer.
const paler = colour =>
  [16, 8, 0].reduce((all, at, i) => all | (Math.round(((colour >> at) & 255) * 0.86 + 255 * [0.14, 0.13, 0.11][i]) << at), 0);

// Its doors are where the ways of the campus lead to it, shut; with none of them, in the middle of its longest wall.
const DOOR = { wide: 1.8, leaves: 2, barred: true };
function doorsOf(line, points) {
  const own = entrances.filter(({ house }) => house.line === line);
  if (own.length) return own.map(({ x, z }) => ({ ...DOOR, at: [x - points[0][0], z - points[0][1]] }));
  let best = { long: 0 };
  const outline = points.map(([x, z]) => [x - points[0][0], z - points[0][1]]);
  outline.forEach(([bx, bz], i) => {
    const [ax, az] = outline.at(i - 1),
      long = Math.hypot(bx - ax, bz - az);
    if (long > best.long) best = { long, at: [(ax + bx) / 2, (az + bz) / 2] };
  });
  return [{ ...DOOR, at: best.at }];
}

/**
 * @param {object} house A row of `HOUSES`, with what follows of it.
 * @param {string} [house.name='Bina'] @param {string} [house.letter] What it is called, the letter before the name. @param {string} house.line Its outline, `x,z` by `x,z`.
 * @param {number[]} house.storeys How high each is, from the lowest. @param {number} [house.cellars=0] How many of them lie under the ground floor.
 * @param {number} house.colour Its walls. @param {string} [house.roof] `'tiles'`, or flat with gravel. @param {string} [house.look='faculty'] One of the kinds of front above.
 * @param {(x: number, z: number) => number} groundAt The land.
 * @returns {object} A plan for `readBuilding`.
 */
export function closedBody({ name = 'Bina', letter, line, storeys, cellars = 0, colour, roof, look = 'faculty', ...rest }, groundAt) {
  const points = readMapLine(line),
    [x0, z0] = points[0],
    outline = points.map(([x, z]) => [x - x0, z - z0]),
    { windows, wall, top, ...front } = LOOKS[look],
    last = storeys.length - 1,
    // a storey under the lowest, blind, for its feet in the slope
    levels = [
      { height: FOOT, front: null },
      ...storeys.map((height, i) => ({ height, ...(i < cellars ? { front: { windows } } : top && i === last && { front: top }) })),
    ];
  return {
    ...{ name: letter ?? name, at: [x0, z0], y: floorOf({ ...rest, line }, groundAt), outline, cellars: cellars + 1 },
    front: { ...front, windows, wall: { surface: 'render', wear: 0.18, ...wall, colour: paler(colour) } },
    storeys: levels.map((level, i) => ({ ...level, rooms: { name: 'rooms', ...(i === cellars + 1 && { doors: doorsOf(line, points) }) } })),
    roof: roof === 'tiles' ? TILES : FELT,
  };
}

/**
 * The plans of all houses that nobody walks into yet, the same here and in a worker.
 * @param {string[]} open The names of the files of those that are walked into.
 * @returns {object[]}
 */
export const closedPlans = open => HOUSES.filter(({ file }) => !open.includes(file)).map(house => closedBody(house, bareLand));
