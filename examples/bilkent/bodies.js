/**
 * A building of `data/houses.js` as a plan of its outside alone: its true outline and storeys behind windows of its kind, with closed doors.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { floorOnSlope, houseBody } from 'roamwright/geometry/premises/house-body.js';
import { stepFloors } from 'roamwright/geometry/towns/house-fittings.js';
import { HOUSES } from './data/houses.js';
import { DORMITORIES, SHUT_DORMITORIES } from './dorms/index.js';
import { RESEARCH } from './data/research.js';
import { schoolPlans } from './lojmans/school.js';
import { slopePlans } from './lojmans/slope.js';
import { longBlocks } from './lojmans/blocks.js';
import { STAFF_HOUSES } from './staff-quarter.js';
import { stoneHouse } from './lojmans/stone-houses.js';
import { plainPlans } from './outskirts.js';
import { bareLand } from './levels.js';
import { entrances } from './life/entrances.js';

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
  // boarded metal, its boards lying (road/83)
  shed: {
    windows: null,
    bands: Array.from({ length: 17 }, (_, k) => ({
      low: 0.2 + k * 0.2,
      high: 0.31 + k * 0.2,
      out: 0.022,
      surface: 'paint',
      colour: 0xeceade,
    })),
    base: { high: 0.12, out: 0.03, surface: 'concrete', colour: 0x9d988c },
    crown: { kind: 'parapet', high: 0.25, out: 0.08, surface: 'metal', colour: 0xd9d8d0 },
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
// the staff's flats: brown wooden windows, and on every storey long parapets before shaded loggias
LOOKS.staff = {
  windows: {
    every: 3.1,
    width: 1.35,
    sill: 0.95,
    head: 2.35,
    panes: [2, 1],
    bar: 0.075,
    frame: 0x4a3122,
    room: 'home',
    ledge: { out: 0.09, colour: 0xcfc8b8 },
    stain: 0.45,
  },
  balconies: {
    ...{ every: 7.4, wide: 5.6, depth: 1.15, from: 0, least: 8.5, cheeks: 0.16, wear: 0.18 },
    kinds: [
      ['solid', 0.86],
      ['closed', 0.14],
    ],
    things: { plants: 0.45, cooler: 0.18, dish: 0.22 },
    door: { wide: 1.7, high: 2.3, off: -0.9 },
    window: { wide: 1.2, sill: 0.95, head: 2.3, off: 1.4 },
  },
  base: { high: 0.55, out: 0.05, ...STONE },
};
// The committee house has white paired casements over the dark ground-floor glazing.
LOOKS.cottage = {
  margin: 0.5,
  windows: {
    every: 3,
    width: 1.88,
    sill: 0.81,
    head: 2.42,
    panes: [2, 1],
    bar: 0.12,
    sunk: 0.06,
    frame: 0xf0f8ff,
    room: 'office',
    ledge: { out: 0.07, colour: 0xe0e7e9 },
  },
  ground: { windows: { every: 3.42, width: 2.38, sill: 0.77, head: 2.55, bar: 0.075, frame: 0x746f68, ledge: null } },
  entrance: { wide: 3.2, high: 2.55, panes: [4, 1], frame: 0x7a756e, bar: 0.11 },
  bands: { low: -0.07, high: 0, out: 0.035, surface: 'render', colour: 0xc4bcaa },
  base: { high: 0.16, out: 0.05, ...STONE },
};

/** The fronts of single stretches of a house's wall. */
const STRETCHES = {
  ...LOOKS,
  // a drum's galleries, one over another: a deep ribbed parapet before a dark recess with glass between upright fins
  galleries: {
    isBelow: true, // the slope leaves the cellars open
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
    only: [0],
    windows: {
      every: 40,
      width: 3.5,
      sill: 0.95,
      head: 2.9,
      sunk: 0.45,
      panes: [4, 11],
      bar: 0.11,
      frame: 0xd8cfb8,
      room: 'hall',
      span: 3,
    },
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
  HIPPED = { kind: 'pitched', slope: 0.42, eave: 0.7, surface: 'pantiles', colour: 0xa4523a, wear: 0.45, parts: 'wings', chimneys: 1 },
  ROOFS = {
    white: { ...SHEET, colour: 0xdad6cb }, // the halls by 1606. Cadde, as the satellite shows them
    tiles: TILES,
    sheet: { kind: 'flat', surface: 'metal', colour: 0xc9c5bb },
    hipped: HIPPED,
    cottage: {
      ...HIPPED,
      colour: 0xb0806f,
      stack: { high: 0.4 },
      soffit: { surface: 'paint', colour: 0xc3c8c6, wear: 0.35 },
    },
  },
  FELT = { kind: 'flat', surface: 'gravel', colour: 0x97938a };

/**
 * @param {object} house A row of `HOUSES`. @param {number} [house.y] Its ground floor, metres, where that is known. @param {string} house.line Its outline.
 * @param {(x: number, z: number) => number} groundAt The land.
 * @returns {number} The ground floor: its own, or by the land under its corners.
 */
export const floorOf = ({ y, line }, groundAt) => y ?? floorOnSlope(readMapLine(line), groundAt);

const corner = text => readMapLine(text)[0];

/**
 * @param {object} house A row of `HOUSES`, as `houseBody` takes it but for what follows.
 * @param {string} [house.name='Bina'] @param {string} [house.letter] What it is called, the letter before the name. @param {string} house.line Its outline, `x,z` by `x,z`.
 * @param {string | object} [house.roof] `'tiles'`, `'hipped'`, `'cottage'`, or as a plan has it; flat with gravel unless told. @param {string} [house.door] Where its door is, `x,z`, where no way of the map leads to it. @param {string} [house.look='faculty'] One of the kinds of front above.
 * @param {boolean} [house.panels] Its flat roof carries panels to the sun (`sunRoofed`).
 * @param {{ from: string, to: string, look: string }[]} [house.fronts] Stretches of its wall from one corner on to another that have a front of their own.
 * @param {(x: number, z: number) => number} groundAt The land.
 * @returns {object} A plan for `readBuilding`.
 */
export const closedBody = ({ name = 'Bina', letter, line, roof, look = 'faculty', fronts = [], door, panels: _, ...house }, groundAt) =>
  houseBody(
    {
      ...{ ...house, name: letter ?? name, points: readMapLine(line), look },
      fronts: fronts.map(({ from, to, ...row }) => ({ ...row, from: corner(from), to: corner(to) })),
      doors: door ? [corner(door)] : entrances.filter(each => each.house.line === line).map(({ x, z }) => [x, z]), // where the ways of the campus lead to it
      roof: ROOFS[roof] ?? roof ?? (look === 'works' ? SHEET : FELT),
    },
    { looks: STRETCHES, groundAt },
  );

/**
 * @param {(x: number, z: number) => number} groundAt The land.
 * @returns {{ points: number[][], y: number }[]} The flat roofs of `HOUSES` that are covered with panels to the sun, for `sunFields`.
 */
export const sunRoofed = groundAt =>
  HOUSES.filter(({ panels }) => panels).map(house => ({
    points: readMapLine(house.line),
    y: floorOf(house, groundAt) + house.storeys.reduce((sum, high) => sum + high, 0) + 0.05,
  }));

let staffs = null; // asked for by the houses and by those who go up to their doors
const plainOnes = () => (staffs ??= plainPlans(bareLand));

/** @returns {object[]} The steps before the doors of the houses round about, for `heightOnFloors`. */
export const doorSteps = () => plainOnes().flatMap(({ fittings = [] }) => fittings.flatMap(stepFloors));

/**
 * The plans of all houses that nobody walks into yet, the same here and in a worker.
 * @param {string[]} open The names of the files of those that are walked into.
 * @returns {object[]}
 */
export const closedPlans = open => [
  ...[
    ...HOUSES.filter(
      ({ file, name, onSlope, ofSchool }) => !open.includes(file) && !onSlope && !ofSchool && !DORMITORIES.some(plan => plan.name === name),
    ),
    ...STAFF_HOUSES.filter(({ block }) => !block),
  ].map(house => RESEARCH[house.file] ?? stoneHouse(house, bareLand) ?? closedBody(house, bareLand)),
  ...longBlocks(),
  ...slopePlans(bareLand),
  ...schoolPlans(bareLand),
  ...SHUT_DORMITORIES,
  ...plainOnes(),
];
