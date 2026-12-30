/**
 * SB, the Faculty of Science's house of mathematics: a wing along the walk with its porch at the east end, another going south from its west end, and between
 * them a front that steps back in a wide curve.
 *
 * The plan lies along the house's own walls, `[0, 0]` in the middle of its east end, where the door is. Its outline is from OpenStreetMap (© OpenStreetMap
 * contributors, ODbL). Known: the outline, the door with its nine steps, the stair behind the tall window beside it, the names of the rooms Z03, Z04, Z10 and
 * Z11. The rest of the rooms, and where the named ones lie, is a guess.
 *
 * @module
 */
import { storeyRooms } from 'roamwright/geometry/premises/storey-pattern.js';
import { atDoor, seatedRound, studyTables } from 'roamwright/geometry/rooms/furniture-groups.js';
import { spacedCurve } from 'roamwright/math/plane/curve.js';
import { FACULTY_WALL } from '../data/houses.js';
import { board, dressedAs, hose, picture, pots, seats } from '../dress.js';
import { USES } from '../house-uses.js';
import { CHANGES, DAY, EVENING, LECTURES, OFFICE } from '../hours.js';
import { SCIENCE } from '../notices.js';
import { PANELS } from '../square.js';

const RENDER = FACULTY_WALL.SB,
  TRAVERTINE = 0xcdbfa4,
  DARK = 0x232527,
  GRANITE = 0x4a4c4f,
  BLUE = 0x3b5a78,
  LINEN = 0x9aa39a;

// The corridors: grey as high as a shoulder, and a ceiling that hangs lower than the rooms'.
const way = {
    floor: { surface: 'tile', colour: 0xbdb9af, wear: 0.25 },
    wall: { surface: 'paint', colour: 0xe8e5dc, wear: 0.2, dado: { high: 1.15, surface: 'paint', colour: 0xa5aaa8 }, skirting: { colour: 0x8f8b80, surface: 'granite' } }, // prettier-ignore
    ceiling: { high: 3 },
  },
  hallFloor = { floor: { surface: 'granite', colour: 0xb7b2a8, wear: 0.2 } };

// The hall's walls are clad with pale stone as high as a hand reaches.
const HALL_WALL = { surface: 'paint', colour: 0xf0ede4, wear: 0.16, dado: { high: 1.15, surface: 'stone', colour: TRAVERTINE } };

// What hangs and stands along the corridors of every storey, where no door is.
const DRESS = {
  east: [board(SCIENCE, [-13.4, 2.29, Math.PI]), hose([-21, 2.29, Math.PI]), seats([-28.5, 2.06, Math.PI])],
  middle: [board(SCIENCE, [-20.6, 11.51]), hose([-29, 11.51])],
  west: [board(SCIENCE, [-34.11, 7, -Math.PI / 2]), hose([-34.11, 20, -Math.PI / 2]), seats([-34.34, 17, -Math.PI / 2])],
};

// One floor: the hall at the east end, the wing along the walk, the wing to the south, and what lies between them behind the curved front.
const FLOOR = {
  ...{ cut: 'x', at: [-9] },
  parts: [
    {
      ...{ cut: 'z', at: [0, 2.4] },
      parts: [
        { cut: 'x', at: [-33, -25, -17], parts: [{ slot: 'north', to: 'corridorEast' }] },
        {
          name: 'corridorEast',
          ...way,
          things: DRESS.east,
          sides: { corridorWest: 'open' },
          doors: [{ to: 'hall', wide: 1.8, leaves: 2, high: 2.3, look: { panes: true } }],
        },
        {
          ...{ cut: 'x', at: [-36.4, -34] },
          parts: [
            {
              cut: 'z',
              at: [10, 18.6, 27, 30.6, 39],
              parts: [
                { slot: 'west', to: 'corridorWest' },
                { name: 'stairWest', sides: { corridorWest: 'open' } },
                { slot: 'southWest', to: 'corridorWest' },
              ],
            },
            { name: 'corridorWest', ...way, things: DRESS.west },
            {
              ...{ cut: 'z', at: [11.4, 13.6, 24] },
              parts: [
                { cut: 'x', at: [-25.6, -17.2], parts: [{ slot: 'first', to: 'corridorMiddle' }] },
                { name: 'corridorMiddle', ...way, things: DRESS.middle, sides: { corridorWest: 'open' } },
                { cut: 'x', at: [-24.6], parts: [{ slot: 'second', to: 'corridorMiddle' }] },
                { cut: 'z', at: [35], parts: [{ slot: 'last', to: 'corridorWest' }] },
              ],
            },
          ],
        },
      ],
    },
    {
      cut: 'z',
      at: [8.5],
      parts: [
        { name: 'hall', ...hallFloor, wall: HALL_WALL },
        { slot: 'beside', to: 'hall' },
      ],
    },
  ],
};

const STAIRS = [
  { area: [-8.6, -9.4, -5.4, -3.6], up: '-z', turns: 1, surface: 'granite', colour: GRANITE },
  { area: [-43, 27.2, -37.4, 30.4], up: '-x', turns: 1, surface: 'granite', colour: GRANITE },
];

// What the three upper floors have, each with its letter.
const UPPER = {
  hall: {
    things: [
      ...[seats([-5, 8.16, Math.PI]), pots([-0.8, 7.7], [-8.3, 7.7], [-0.7, -9.2])],
      ...studyTables(BLUE, [-2.2, -6.6], [-2.2, -3.2]),
      ...[picture([-8.97, 5.8, Math.PI / 2]), board(SCIENCE, [-8.89, -1.9, Math.PI / 2])],
    ],
  },
  beside: [['office{floor}Hall', 'office', 0.72]],
  north: ['office{floor}1', 'office{floor}2', 'office{floor}3', 'office{floor}4'],
  west: ['office{floor}5', 'office{floor}6', 'office{floor}7'],
  southWest: ['office{floor}8', ['washroom', 'washroom']],
  first: [['class{floor}A', 'classroom'], ['class{floor}B', 'classroom'], ['class{floor}C', 'classroom']], // prettier-ignore
  second: [['class{floor}D', 'classroom'], ['class{floor}E', 'classroom']], // prettier-ignore
  last: [['seminar{floor}', 'seminarRoom'], ['computers{floor}', 'computerRoom']], // prettier-ignore
};
const ON_THE_BRIDGE = { corridorWest: { doors: [{ at: [-35.2, 48.18], wide: 1.8, high: 2.4, kind: 'open', name: 'to SA' }] } };
const upper = (floor, more) => storeyRooms(FLOOR, { ...UPPER, ...more }, { uses: USES, use: 'office', words: { floor } });

/** The house as `readBuilding` takes it: four storeys, whole inside. */
export default {
  name: 'Fen Fakültesi (SB)',
  ...{ at: [-54.7, 76], y: 4.4, turn: -0.056 },
  outline: [
    ...[[-41.1, -9.9], [-0.1, -9.9], [0.1, 8.3], [-4.2, 8.6], [-4.6, 14.9], [-12.6, 20.8], [-18.8, 27.4], [-22.2, 33.1], [-24.6, 40.5]], // prettier-ignore
    ...[[-24.6, 47.6], [-42.8, 48.6], [-42.5, 38.7], [-46.4, 39], [-47, 0], [-40.6, 0]], // prettier-ignore
  ],
  style: {
    ...dressedAs(SCIENCE, ['oscilloscope', 'globe', 'microscope', 'circuitBoard', 'book', 'wonCup', 'powerSupply', 'beaker']),
    wall: { surface: 'paint', colour: 0xe8e5dc, wear: 0.2, skirting: { colour: 0x8f8b80, surface: 'granite' } },
    floor: { surface: 'tile', colour: 0xc2beb4, wear: 0.2 },
    rail: { high: 1, colour: 0x3a3c3e, hand: 0x8d6a45 },
    door: { color: 0x8d6a45 },
  },
  front: {
    wall: { surface: 'render', colour: RENDER, wear: 0.06 },
    // small windows, each of nine square holes
    windows: { every: 2.6, width: 1.25, sill: 1, head: 2.25, panes: [3, 3], bar: 0.14, frame: RENDER, sunk: 0.24 },
    base: { high: 0.6, out: 0.04, surface: 'stone', colour: TRAVERTINE },
    crown: { kind: 'parapet', high: 0.9, surface: 'render', colour: RENDER, wear: 0.25 },
  },
  fronts: [
    // the end with the porch: a tall slot of dark glass before the stair, else blind but for small holes
    {
      near: [0, 0],
      windows: { at: [2.8, 14.8], width: 1.4, sill: 0.3, head: 3.5, panes: [2, 4], bar: 0.05, frame: DARK, sunk: 0.3 },
    },
    { near: [0, 0], storeys: [0], windows: null },
    ...[[-8, 18], [-16, 24], [-20, 30], [-23, 37]].map(near => ({ near, windows: { band: true, every: 1.5, sill: 0.95, head: 2.4, panes: [1, 1], bar: 0.06, frame: DARK } })), // prettier-ignore
  ],
  lifts: [{ area: [-11.2, 2.4, -9, 4.6], door: '+x' }], // beside the way from the hall into the wing
  storeys: [
    {
      height: 4.7, // the first floor lies as high as SA's, for the bridge between them
      stairs: STAIRS,
      rooms: storeyRooms(
        FLOOR,
        {
          hall: {
            doors: [
              { at: [0, 1.2], wide: 1.8, high: 2.4, leaves: 2, name: 'main', look: { panes: true, color: DARK, of: 'iron' } },
              { at: [0, 4.2], wide: 1.8, high: 2.4, leaves: 2, name: 'beside', look: { panes: true, color: DARK, of: 'iron' } },
            ],
            things: [
              ...[
                board(SCIENCE, [-3.2, 8.39, Math.PI]),
                seats([-4.4, 8.16, Math.PI]),
                pots([-0.8, 7.7], [-0.8, -1], [-0.8, -9.1], [-8.4, 7.8]),
              ],
              { thing: 'radiator', places: [[-3, -9.4, 0]] },
              { thing: 'doormat', wide: 1.8, deep: 1.1, places: [[-0.95, 1.2, Math.PI / 2], [-0.95, 4.2, Math.PI / 2]] }, // prettier-ignore
              // low chairs round two low tables on a carpet, beside the windows
              { thing: 'rug', wide: 3.4, deep: 5.6, places: [[-2.4, -5.4]] },
              { thing: 'roundTable', wide: 0.8, high: 0.42, places: [[-2.4, -6.9], [-2.4, -3.9]] }, // prettier-ignore
              ...[[-2.4, -6.9], [-2.4, -3.9]].map(middle => seatedRound('tubChair', middle, 4, 1.05, { cloth: LINEN })), // prettier-ignore
              // what the house shows of its science: models behind glass, and pictures over them
              { thing: 'showcase', wide: 1.1, places: [[-8.72, 5.6, Math.PI / 2], [-8.72, 7, Math.PI / 2]] }, // prettier-ignore
              picture([-8.97, -1.2, Math.PI / 2], [-8.97, -2.5, Math.PI / 2]),
            ],
          },
          beside: [['porter', 'office', 0.72]],
          north: ['Z01', 'Z02', 'Z03', 'Z04'],
          west: [['officeA', 'office'], ['officeB', 'office'], ['officeC', 'office']], // prettier-ignore
          southWest: [['officeD', 'office'], ['officeE', 'office']], // prettier-ignore
          first: ['Z10', 'Z11', 'Z12'],
          second: ['Z05', ['waiting', 'waitingRoom']],
          last: [['computers', 'computerRoom'], ['seminar', 'seminarRoom']], // prettier-ignore
        },
        { uses: USES, use: 'classroom' },
      ),
    },
    { height: 3.6, stairs: STAIRS, rooms: upper('A', ON_THE_BRIDGE) },
    { height: 3.6, stairs: STAIRS, rooms: upper('B') },
    { height: 3.6, rooms: upper('C') },
  ],
  roof: { kind: 'flat' },
};

/** What stands outside it, in the plan's frame, heights over its ground floor: `things` as a room has them, `flights` as `layFlight` takes them (each foot is the
 *  land's level there), `colonnades` and `bridges` as the questions on the form of a plan have them. */
export const around = {
  // nine broad steps in the deep porch, up to the two doors
  flights: [
    // from the lane beside B up to the terrace
    { from: [2.9, -9.3], to: [3.5, -5.7], y0: -3.2, y1: -1.8, width: 3.4, steps: 9, surface: 'stone', colour: TRAVERTINE, cheeks: { width: 0.4, rise: 0.25, surface: 'stone', colour: TRAVERTINE }, rail: { at: [1] } }, // prettier-ignore
    { from: [4.95, 2.7], to: [1.6, 2.7], y0: -1.8, y1: 0, width: 6.4, steps: 11, surface: 'stone', colour: TRAVERTINE, cheeks: { width: 0.5, rise: 0.3, surface: 'stone', colour: TRAVERTINE } }, // prettier-ignore
  ],
  // one level under the canopy and before the steps
  aprons: [{ outline: [[0.1, -5.2], [0.1, -1], [5, -1], [5, 6.2], [7.6, 6.2], [11, 2.4], [13.6, -2], [13.8, -8.4], [8, -6.6]], y: -1.8, ...PANELS }], // prettier-ignore
  // the canopy that flies in a curve towards the square, as a bridge would: a broad pale eave on short posts over clusters of travertine, two square columns with a fluted
  // shaft between and a block for their head
  colonnades: [
    {
      line: spacedCurve([[0, -2.5], [4.6, -2.7], [9.2, -4.2], [13, -7.4]], 0.7), // prettier-ignore
      ...{ foot: -1.8, high: 7.76, every: 5.6, pair: 1.15, column: { kind: 'square', broad: 0.7 } },
      ...{ plinth: { high: 0.18, out: 0.15 }, head: { high: 2.2, out: 0.1 }, between: { kind: 'fluted', broad: 0.52, out: 0.2 } },
      post: { high: 0.7, broad: 0.8, surface: 'concrete', colour: RENDER },
      beam: { high: 1.3, deep: 3.4, surface: 'concrete', colour: RENDER },
      ...{ surface: 'stone', colour: TRAVERTINE },
    },
  ],
  services: { pipes: 13, boxes: 0.08, units: 4, hoods: 7, colour: RENDER, seed: 5 },
  things: [
    ...[1.2, 4.2].flatMap(z => atDoor([0.05, z, Math.PI / 2], { lamps: false })),
    { thing: 'wallName', letters: { text: 'SB', high: 0.55, out: 0.05, color: 0x4a4642 }, y: 3.1, places: [[0.02, -6.5, Math.PI / 2]] },
    {
      thing: 'doorCanopy',
      wide: 7,
      deep: 1.5,
      high: 3,
      thick: 0.3,
      posts: 0,
      lamps: 3,
      of: 'stone',
      color: RENDER,
      places: [[0, 2.7, Math.PI / 2]],
    },
  ],
};

/** Who is in it and when, for whoever lets people in: `use`, the things or the way of a room they use, `rooms` by name (all that have it, unless told), what they
 *  do, which `share` of the places is taken (or how `many` there are), and the hours of the clock. */
export const people = [
  { use: 'tabletChair', does: 'listen', share: 0.65, hours: LECTURES },
  { use: 'whiteboard', does: 'teach', many: 1, hours: LECTURES },
  { use: 'corridor', does: 'walk', many: 24, hours: CHANGES },
  { use: 'corridor', does: 'walk', many: 4, hours: DAY },
  { use: 'stair', does: 'walk', many: 10, hours: CHANGES },
  { use: 'beamSeats', does: 'sit', with: ['book', 'phone', 'laptop'], share: 0.4, hours: DAY },
  { use: 'swivelChair', does: 'write', share: 0.55, hours: OFFICE },
  { use: 'computerPlace', does: 'type', share: 0.5, hours: DAY },
  { use: 'computerPlace', does: 'type', share: 0.25, hours: EVENING },
  { use: 'tubChair', does: 'sit', with: ['coffee', 'phone', 'book'], share: 0.5, hours: DAY },
  { use: 'shellChair', does: 'write', share: 0.5, hours: DAY },
  { use: 'shellChair', does: 'write', share: 0.25, hours: EVENING },
  { rooms: ['hall'], does: 'talk', many: 6, hours: CHANGES },
  { rooms: ['around'], use: 'steps', does: 'sit', with: ['coffee', 'phone'], many: 5, hours: DAY },
];

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'front', eye: [27, -0.8, -20], look: [-6, 5.5, 0] },
  { name: 'door', eye: [14, 0.3, 8], look: [0, 2.5, 1.5] },
  { name: 'curve', eye: [8, 2.2, 46], look: [-20, 6, 18] },
  { name: 'hall', eye: [-1.1, 1.7, 6.8], look: [-6.4, 1.3, -6], fov: 68 },
  { name: 'corridor', eye: [-10.4, 1.7, 0.9], look: [-34, 1.3, 1.4] },
  { name: 'classroom', eye: [-26.4, 1.7, -1.1], look: [-32, 1.2, -8.5], fov: 68 },
];
