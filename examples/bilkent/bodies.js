/**
 * A building of `data/houses.js` as a plan of its outside alone: its true outline and storeys behind windows of its kind, with closed doors.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { bentOutline } from 'roamwright/math/plane/curve.js';
import { HOUSES } from './data/houses.js';
import { bareLand } from './levels.js';
import { entrances } from './life/entrances.js';

const FOOT = 5, // metres its walls go down under its lowest floor: the campus lies on a slope
  LOW = 0.6; // where on a slope a floor lies that nobody has told, between the lowest corner of the house and the highest

const DARK = 0x3a4148,
  CREAM = 0xdfd5bd,
  STONE = { surface: 'stone', colour: 0xa69c8c },
  // a faculty's window: its rooms behind their own blinds, a slab under it, and what the rain has washed off that
  WINDOW = { room: 'school', ledge: { out: 0.07, high: 0.05 }, stain: 0.55 },
  EAVE = { kind: 'parapet', high: 0.7, out: 0.12, surface: 'concrete', colour: 0xb8b2a6 };

/** The fronts of each kind of house, as `front` of a plan has them. */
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
    windows: { every: 5.4, width: 4.4, sill: 1.35, head: 3, panes: [4, 1], bar: 0.07, frame: 0x3d464b, room: 'office', stain: 0.4 },
    // gates that roll up, one beside another along the yard
    ground: {
      windows: { every: 8.1, width: 4.2, sill: 0.05, head: 3.35, sunk: 0.25, panes: [1, 7], bar: 0.1, frame: 0x5d6f78, room: 'store' },
    },
    piers: { every: 8.1, width: 0.45, out: 0.12, surface: 'concrete', colour: 0x9a9a94 },
    base: { high: 0.9, out: 0.05, surface: 'concrete', colour: 0x8c8c88 },
    crown: { kind: 'parapet', high: 0.9, out: 0.1, surface: 'metal', colour: 0x4d6472 },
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
  // cream walls without a window but where a stretch of them says so
  plain: {
    windows: null,
    crown: { kind: 'eave', high: 1.5, out: 0.12, surface: 'render', colour: CREAM },
  },
  // pairs of windows between bands of plaster, under a parapet faced with tiles
  paired: {
    windows: { ...WINDOW, every: 3.3, width: 0.9, group: 2, gap: 0.25, sill: 1.05, head: 2.6, panes: [1, 2], bar: 0.06, frame: 0x4c3f33 },
    bands: { low: -0.35, high: 0.8, out: 0.09, surface: 'render', colour: 0xddd0b4 },
    base: { high: 0.6, out: 0.05, ...STONE },
    crown: { kind: 'parapet', high: 1.1, out: 0.1, surface: 'stone', colour: 0xd5cbb6 },
  },
};
/** The fronts of single stretches of a house's wall. */
const STRETCHES = {
  ...LOOKS,
  // a drum's galleries, one over another: a deep ribbed parapet before a dark recess with glass between upright fins
  galleries: {
    windows: {
      band: true,
      every: 1.2,
      sill: 1.45,
      head: 3.28,
      sunk: 0.3,
      panes: [1, 1],
      bar: 0.07,
      frame: 0x5b4330,
      room: 'hall',
      stain: 0,
    },
    wall: { surface: 'render', colour: 0x4d453b },
    margin: 0.02,
    bands: [
      { low: -0.32, high: 1.3, out: 0.75, under: 2, surface: 'render', colour: CREAM, wear: 0.3 },
      { low: 1.3, high: 1.42, out: 0.6, under: 2, surface: 'concrete', colour: 0xb9ad94 },
    ],
    fins: { every: 2.4, width: 0.14, out: 0.62, surface: 'render', colour: CREAM },
    crown: { kind: 'eave', high: 2.1, out: 0.55, surface: 'render', colour: CREAM },
  },
  grid: {
    windows: { every: 40, width: 3.5, sill: 0.95, head: 2.9, sunk: 0.45, panes: [4, 11], bar: 0.11, frame: 0xd8cfb8, room: 'hall' },
    wall: { surface: 'stone', colour: 0xddd2b8 },
  },
  folded: {
    windows: { band: true, every: 2.44, sill: 0.35, head: 3.1, sunk: 0.3, panes: [2, 3], bar: 0.07, frame: 0x3d3a37, room: 'hall' },
    margin: 0,
    piers: { every: 2.44, width: 1.35, out: 0.5, surface: 'stone', colour: 0xe0d6c0 },
    bands: null,
  },
  bay: {
    windows: { band: true, every: 1.2, sill: 0.1, head: 3.4, sunk: 0.1, panes: [1, 2], bar: 0.09, frame: 0xf0efec, room: 'hall' },
    wall: { surface: 'render', colour: 0xf0eee8 },
    bands: null,
  },
  fins: {
    windows: { band: true, every: 1.45, sill: 0.5, head: 3.2, sunk: 0.35, panes: [1, 4], bar: 0.1, frame: 0x8d8472, room: 'hall' },
    margin: 0,
    fins: { every: 1.45, width: 0.2, out: 0.55, surface: 'render', colour: 0xf2f0ea },
    bands: null,
  },
};
const TILES = { kind: 'flat', surface: 'tiles', colour: 0xa9573c },
  SHEET = { kind: 'flat', surface: 'metal', colour: 0x7a8388 },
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

// A stretch of a house's wall from one corner of its outline on to another, side by side, each as a row of a plan's `fronts`.
const SUNK_GRID = 3; // storeys a tower's grid of panes goes up through
function stretchOf({ from, to, look }, outline, [x0, z0], cellars) {
  const corner = text => {
      const [[x, z]] = readMapLine(text);
      return outline.findIndex(([ox, oz]) => Math.hypot(ox + x0 - x, oz + z0 - z) < 0.05);
    },
    [first, last] = [corner(from), corner(to)],
    rows = [];
  if (first < 0 || last < 0) throw new RangeError(`no corner of the house at ${first < 0 ? from : to}`);
  for (let i = first; i !== last; i = (i + 1) % outline.length) {
    const [a, b] = [outline[i], outline[(i + 1) % outline.length]],
      near = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
      { windows, ...words } = STRETCHES[look];
    // a drum's galleries go down into the cellars, which the slope leaves open
    if (look === 'galleries')
      rows.push({ near, ...words, windows }, { near, storeys: Array.from({ length: cellars }, (_, k) => k + 1), windows });
    else if (look !== 'grid') rows.push({ near, ...words, windows });
    else rows.push({ near, ...words, windows: null }, { near, storeys: [cellars + 1], windows: { ...windows, span: SUNK_GRID } });
  }
  return rows;
}

/**
 * @param {object} house A row of `HOUSES`, with what follows of it.
 * @param {string} [house.name='Bina'] @param {string} [house.letter] What it is called, the letter before the name. @param {string} house.line Its outline, `x,z` by `x,z`.
 * @param {number[]} house.storeys How high each is, from the lowest. @param {number} [house.cellars=0] How many of them lie under the ground floor.
 * @param {number} house.colour Its walls. @param {string} [house.roof] `'tiles'`, or flat with gravel. @param {string} [house.look='faculty'] One of the kinds of front above.
 * @param {{ from: string, to: string, look: string }[]} [house.fronts] Stretches of its wall from one corner on to another that have a front of their own.
 * @param {number} [house.bent] Metres between the points of its round walls, where its outline has too few.
 * @param {(x: number, z: number) => number} groundAt The land.
 * @returns {object} A plan for `readBuilding`.
 */
export function closedBody(
  { name = 'Bina', letter, line, storeys, cellars = 0, colour, roof, look = 'faculty', fronts = [], bent, ...rest },
  groundAt,
) {
  const told = readMapLine(line),
    points = bent ? bentOutline(told, { spacing: bent, straight: 9, corner: 0.45 }) : told,
    [x0, z0] = points[0],
    outline = points.map(([x, z]) => [x - x0, z - z0]),
    { windows, wall, ground, ...front } = LOOKS[look],
    // a storey under the lowest, blind, for its feet in the slope
    levels = [
      { height: FOOT, front: null },
      ...storeys.map((height, i) => ({
        height,
        ...(i < cellars && { front: { windows } }),
        ...(i === cellars && ground && { front: ground }),
      })),
    ];
  return {
    ...{ name: letter ?? name, at: [x0, z0], y: floorOf({ ...rest, line }, groundAt), outline, cellars: cellars + 1 },
    front: { ...front, windows, wall: { surface: 'render', wear: 0.12, ...wall, colour: paler(colour) } },
    fronts: fronts.flatMap(stretch => stretchOf(stretch, outline, [x0, z0], cellars)),
    storeys: levels.map((level, i) => ({ ...level, rooms: { name: 'rooms', ...(i === cellars + 1 && { doors: doorsOf(line, points) }) } })),
    roof: roof === 'tiles' ? TILES : look === 'works' ? SHEET : FELT,
  };
}

/**
 * The plans of all houses that nobody walks into yet, the same here and in a worker.
 * @param {string[]} open The names of the files of those that are walked into.
 * @returns {object[]}
 */
export const closedPlans = open => HOUSES.filter(({ file }) => !open.includes(file)).map(house => closedBody(house, bareLand));
