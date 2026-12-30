/**
 * L: three low blocks of two storeys, LA, LB and LC, side by side and joined by a bar with one corridor through all three.
 *
 * The plan lies along the house's own walls. Its outline is from OpenStreetMap (© OpenStreetMap contributors, ODbL), the
 * sides of its blocks drawn straight by less than 0.4 m. Known: the outline, the one door with its ramp in the inner corner, the panels in two colours. All rooms and both stairs are a guess.
 *
 * @module
 */
import { storeyRooms } from 'roamwright/geometry/premises/storey-pattern.js';
import { atDoor, lounge, studyTables } from 'roamwright/geometry/rooms/furniture-groups.js';
import { FACULTY_WALL } from '../data/houses.js';
import { board, dressedAs, picture, pots } from '../dress.js';
import { CHANGES, DAY, LECTURES, OFFICE } from '../hours.js';
import { TONGUES } from '../notices.js';

const BEIGE = FACULTY_WALL.L,
  CREAM = 0xc6c1b5,
  WHITE = 0xecebe6;

// One end of a block: rooms on both sides of its own corridor, which begins at the long one.
const wing = (end, at) => [
  { cut: 'z', at, parts: [{ slot: `${end}West`, to: `${end}Corridor` }] },
  { name: `${end}Corridor`, sides: { corridor: 'open' } },
  { cut: 'z', at, parts: [{ slot: `${end}East`, to: `${end}Corridor` }] },
];
// The rooms of a block. At its north end the corridor is too narrow for a door but at `far` along the way.
const roomsIn = (block, use, far = 0.7) => ({
  [`${block}northWest`]: [1, 2].map(number => [`${block}{floor}north${number}`, use, far]),
  [`${block}northEast`]: [3, 4].map(number => [`${block}{floor}north${number}`, use, far]),
  [`${block}southWest`]: [1, 2, 3].map(number => [`${block}{floor}south${number}`, use, 0.3]),
  [`${block}southEast`]: [4, 5, 6].map(number => [`${block}{floor}south${number}`, use, 0.3]),
});

const QUARTER = Math.PI / 2,
  BLUE = 0x3f6076,
  OCHRE = 0xb9853a;

// The hall over the entrance, where one waits for an oral exam or practises for it: easy chairs, tables, novels to borrow, a clock.
const WAITING = [
  ...lounge(BLUE, [-1.9, -1.9]),
  ...studyTables(OCHRE, [2.6, -1.9]),
  board(TONGUES, [-4.17, -1.8, QUARTER]),
  { thing: 'bookDisplay', places: [[5.05, -1.9, -QUARTER]] },
  pots([-3.7, -0.85], [4.75, -0.95]),
];
// Where the corridor widens between two blocks: two machines with drinks and a high table to stand at.
const NICHE = [
    { thing: 'drinksCabinet', wide: 0.74, places: [[20.4, -2.2, QUARTER], [20.4, -2.95, QUARTER]] }, // prettier-ignore
    { thing: 'highTable', wide: 0.7, places: [[24, -2.9]] },
    { thing: 'sortingBins', places: [[27, -2.2, Math.PI]] },
  ],
  LINES = [-12.9, -10.7, -5.6, 4.8, 11.1, 13.3, 19.65, 28.4, 35, 37.2],
  SOUTH_LINES = [-12.9, -10.7, -4.25, 5.35, 11.1, 13.3, 19.65, 28.3, 35, 37.2];

const NORTH = [-15.6],
  SOUTH = [4.6, 13];
const FLOOR = {
  ...{ cut: 'z', at: [-6.1, -3.7] },
  parts: [
    {
      ...{ cut: 'x', at: LINES },
      parts: [
        ...wing('LAnorth', NORTH),
        { name: 'stairWest', sides: { corridor: 'open' } },
        ...wing('LBnorth', NORTH),
        { name: 'stairEast', sides: { corridor: 'open' } },
        ...wing('LCnorth', NORTH),
      ],
    },
    { name: 'corridor' },
    {
      ...{ cut: 'x', at: SOUTH_LINES },
      parts: [
        ...wing('LAsouth', SOUTH),
        { name: 'lobby', sides: { corridor: 'open' } },
        ...wing('LBsouth', SOUTH),
        { name: 'niche', sides: { corridor: 'open' }, things: NICHE },
        ...wing('LCsouth', SOUTH),
      ],
    },
  ],
};

/** The house as `readBuilding` takes it: two storeys, whole inside. */
export default {
  name: 'L Binası',
  ...{ at: [59, -19], y: -0.9, turn: -0.05 },
  outline: [
    ...[[-11.3, 22.5], [-4.25, 22.4], [-4.25, 0], [5.35, -0.2], [5.35, 17.8], [13, 17.8], [13.1, 21.2], [19.65, 21], [19.65, -1.6], [28.3, -1.8]], // prettier-ignore
    ...[[28.3, 17.2], [35.9, 17.1], [36, 20.5], [44, 20.3], [43.1, -25.1], [35.5, -25], [35.5, -21.6], [28.4, -21.4], [28.4, -10.4], [19.65, -10.2]], // prettier-ignore
    ...[[19.65, -25.1], [12.2, -24.9], [12.2, -20.8], [4.8, -20.8], [4.8, -9.5], [-5.6, -9.2], [-5.6, -23.8], [-11.5, -23.8], [-11.5, -19.6], [-19.2, -19.6]], // prettier-ignore
    ...[[-18.5, 18.6], [-11.4, 18.5]], // prettier-ignore
  ],
  style: {
    ...dressedAs(TONGUES, ['globe', 'book', 'openBook', 'books', 'teaGlass']),
    wall: {
      surface: 'paint',
      colour: 0xe9e5da,
      wear: 0.18,
      dado: { high: 1.1, surface: 'paint', colour: 0xc2b59c },
      skirting: { colour: 0x7f796c, surface: 'granite' },
    },
    floor: { surface: 'tile', colour: 0xb8b2a4, wear: 0.3 },
    door: { color: 0xb08a5c },
  },
  front: {
    wall: { surface: 'panel', colour: BEIGE, wear: 0.35 },
    windows: { every: 3.1, width: 0.85, group: 2, gap: 0.12, sill: 1, head: 2.3, panes: [1, 1], frame: WHITE },
    piers: { every: 3.1, width: 1.05, out: 0.03, surface: 'panel', colour: BEIGE },
    crown: { kind: 'parapet', high: 0.45, surface: 'panel', colour: CREAM },
  },
  // the ends of the blocks: blind and brown
  fronts: [[-15, 18.5], [-8, 22.4], [9, 17.8], [16.5, 21.1], [32, 17.1], [40, 20.4]].map(near => ({ near, windows: null, piers: null })), // prettier-ignore
  storeys: [
    {
      height: 3.75,
      stairs: [{ area: [-3.9, -8.9, 2.6, -6.4], up: '+x', turns: 1 }, { area: [20.6, -9.6, 27.1, -6.9], up: '+x', turns: 1 }], // prettier-ignore
      rooms: storeyRooms(
        FLOOR,
        {
          lobby: {
            doors: [
              {
                at: [0.4, -0.1],
                wide: 1.1,
                high: 2.2,
                leaves: 1,
                name: 'main',
                glazed: { wide: 5.4, high: 2.8, across: 5, up: [2.3, 0.5], frame: WHITE },
              },
            ],
            things: [
              board(TONGUES, [-4.17, -1.8, QUARTER]),
              pots([4.6, -0.8]),
              { thing: 'doormat', wide: 1.8, deep: 1.1, places: [[0.4, -1, 0]] },
              { thing: 'umbrellaStand', places: [[-1.9, -0.7]] },
              { thing: 'tubChair', cloth: BLUE, places: [[4.7, -2.2, -1.75], [4.6, -3, -1.3]] }, // prettier-ignore
              { thing: 'wallClock', y: 2.35, places: [[-4.17, -3.1, QUARTER]] },
            ],
          },
          ...{ ...roomsIn('LA', 'classroom'), ...roomsIn('LB', 'office'), ...roomsIn('LC', 'classroom') },
        },
        { words: { floor: '0' } },
      ),
    },
    {
      height: 3.75,
      rooms: storeyRooms(
        FLOOR,
        {
          lobby: { things: WAITING },
          stairEast: { things: [picture([28.31, -8.2, -QUARTER])] },
          ...{ ...roomsIn('LA', 'office'), ...roomsIn('LB', 'classroom'), ...roomsIn('LC', 'office') },
        },
        { words: { floor: '1' } },
      ),
    },
  ],
};

const COOLED = [
  [0.35, [-19.05, 2.5, -Math.PI / 2], [-18.75, 11.6, -Math.PI / 2], [43.4, -14.2, Math.PI / 2], [44, 12.4, Math.PI / 2]],
  [4.1, [-19.15, -8.4, -Math.PI / 2], [-18.85, 8.5, -Math.PI / 2], [43.55, -6.4, Math.PI / 2], [43.85, 5.6, Math.PI / 2]],
];

/** What stands outside it, in the plan's frame, heights over its ground floor: `things` as a room has them, `flights` as `layFlight` takes them (each foot is the
 *  land's level there), `colonnades` and `bridges` as the questions on the form of a plan have them. */
export const around = {
  services: { pipes: 12, boxes: 0, colour: 0xe6e2d8, units: 2, hoods: 6, seed: 17 },
  things: [
    ...atDoor([0.4, -0.1, 0], { wide: 4, lamps: false }),
    { thing: 'wallName', letters: { text: 'L', high: 0.55, out: 0.05, color: 0x4a4642 }, y: 3, places: [[4.4, -0.14, 0]] },
    // the air conditioners, on brackets under the windows as their rooms got them
    ...COOLED.map(([y, ...places]) => ({ thing: 'coolingBox', y, places })),
    { thing: 'glassCanopy', wide: 5.6, deep: 1.7, high: 2.9, color: WHITE, places: [[0.4, -0.1, 0]] },
  ],
  // a ramp up to the door, along the wall
  ramps: [{ from: [5, 1.3], to: [1.2, 1.3], y0: -0.22, y1: 0, width: 1.5, rail: { at: [1] } }],
};

/** Who is in it and when, for whoever lets people in: `use`, the things or the way of a room they use, `rooms` by name (all that have it, unless told), what they
 *  do, which `share` of the places is taken (or how `many` there are), and the hours of the clock. */
export const people = [
  { use: 'tabletChair', does: 'listen', with: ['book'], share: 0.6, hours: LECTURES },
  { use: 'whiteboard', does: 'teach', many: 1, hours: LECTURES },
  { use: 'corridor', does: 'walk', many: 18, hours: CHANGES },
  { use: 'corridor', does: 'walk', many: 3, hours: DAY },
  { use: 'stair', does: 'walk', many: 6, hours: CHANGES },
  { use: 'beamSeats', does: 'sit', with: ['book', 'phone'], share: 0.35, hours: DAY },
  { use: 'swivelChair', does: 'write', share: 0.55, hours: OFFICE },
  { rooms: ['lobby', 'niche'], does: 'talk', many: 4, hours: CHANGES },
];

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'front', eye: [-14, 4.3, 42], look: [6, 3, 8] },
  { name: 'door', eye: [2.6, 2.4, 13], look: [0.2, 1.8, 0] },
  { name: 'corridor', eye: [-17.4, 1.7, -4.9], look: [20, 1.4, -4.9] },
  { name: 'lobby', eye: [4.4, 1.7, -3.2], look: [-3.4, 1.4, -1.2], fov: 72 },
  { name: 'classroom', eye: [-17.7, 1.7, -0.6], look: [-18, 1.2, 2.4], fov: 68 },
];
