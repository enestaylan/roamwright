/**
 * The lecture halls, V (OpenStreetMap way 194727778; map data © OpenStreetMap contributors, ODbL). [0, 0] is its north-west corner, x along its north wall.
 * Known: outline, the door in the north wall, the high hall with its boards and gallery, the lecture halls V-01 to V-04 alike. Guessed: the other walls, which
 * hall lies where, the upper rooms.
 *
 * @module
 */
import { roomsTold } from 'roamwright/geometry/premises/rooms-told.js';
import { porterDesk } from 'roamwright/geometry/rooms/furniture-groups.js';
import { AUDIENCE, LECTURES } from '../dress.js';

const STONE = 0xb9a08d,
  CREAM = 0xe2dfd2,
  OAK = 0xc48e51,
  DARK = 0x2b2a28;

const FLOOR = { surface: 'granite', colour: 0x959499, wear: 0.15 },
  WHITE = { surface: 'paint', colour: 0xebe9e3 };

const PANELS = { surface: 'wood', colour: OAK, wear: 0.1 };

// Horizontal shadow gaps across the oak facing, and the blue plate over the landing doors.
const HALL_WALL = {
  ...PANELS,
  joints: { every: 0.6, high: 0.012, colour: 0x825c3c },
  casing: { wide: 0.12, colour: 0x976433, surface: 'wood' },
};
// The long wall is split at each change of room behind it, including both returns of the shaft.
const OAK_WALLS = [11.4, 20.5, 24.6, 30.5].map(x => ({ near: [x, 5.6], ...HALL_WALL }));
const HIGH_BAYS = [12.6, 16.8, 21, 25.2, 29.4];
const LIFT_SIGN = {
  thing: 'roomSign',
  places: [[20.5, 5.52, Math.PI]],
  y: 2.62,
  plate: { wide: 0.58, high: 0.16, from: 0, band: 0, color: 0x234771 },
  name: { text: 'ASANSÖR', high: 0.076, color: 0xf3f3ef },
  under: { text: '' },
};

// Eleven rows that rise from a stage of oak at the north wall, beside the door.
const lecture = (name, middle, door, side = door > middle ? -1 : 1) => ({
  name,
  serves: 'lectureRoom',
  dressing: AUDIENCE,
  towards: '-z',
  hall: {
    foot: [middle, 7.4],
    yaw: Math.PI,
    rows: 11,
    wide: 10,
    deep: 0.88,
    rise: 0.2,
    gap: 2,
    stage: { deep: 2.4, wood: 0xb98d58 },
    boards: null, // fixed to the wall behind the stage
    desks: { wood: 0xddd2ba, paint: 0x9b9d9e }, // cream boards before grey skirts, seats of red-brown wood
    seats: { wood: 0x7a3f2a },
  },
  floor: { surface: 'granite', colour: 0x5c5650 },
  wall: { ...PANELS, dado: { high: 1.2, surface: 'wood', colour: 0xab7f4e } },
  things: [
    {
      thing: 'roundSpeaker',
      places: [
        [middle - 3.95, 5.6, 0],
        [middle + 3.95, 5.6, 0],
      ],
      y: 3.75,
    },
    { thing: 'curtain', places: [[middle, 20.9, Math.PI]], y: 6.52, wide: 2.12, long: 1.73, cloth: 0x252426 },
    { thing: 'slidingBoards', places: [[middle, 5.6, 0]], y: 1.1, wide: 4.8 },
    { thing: 'rollScreen', places: [[middle, 5.6, 0]], y: 3.3, from: 0, wide: 3.2, high: 2 },
    ...[
      [11, 3.2],
      [16.5, 4.3],
    ].map(([z, y]) => ({
      thing: 'roundSpeaker',
      y,
      places: [
        [middle + side * 5.7, z, (-side * Math.PI) / 2],
        [middle - side * 6.1, z, (side * Math.PI) / 2],
      ],
    })),
    { thing: 'tubeTable', places: [[middle + 3.4, 7.2, 0]], y: 0.2, wide: 1.6, deep: 0.7 },
    // what whoever speaks has about them, and what the last lecture left
    { thing: 'laptop', places: [[middle + 3.1, 7.2, Math.PI]], y: 0.94 },
    { thing: 'papers', places: [[middle + 3.75, 7.25, 0.3]], y: 0.94 },
    { thing: 'waterBottle', places: [[middle + 4.05, 7.05, 0]], y: 0.94 },
    { thing: 'swivelChair', places: [[middle + 3.5, 6.45, 0.4]], y: 0.2 },
    { thing: 'lectern', places: [[middle - 3.1, 7.3, 0]], y: 0.2 },
    { thing: 'equipmentRack', places: [[middle + side * 5.3, 6.15, 0]] },
    { thing: 'extinguisher', places: [[middle + side * 5.6, 5.72, 0]], y: 0.45 },
    { thing: 'wallClock', places: [[middle + side * 4.6, 5.6, 0]], y: 3 },
    { thing: 'dayPack', places: [[middle + 2.2, 6.4, 1]], y: 0.2 },
  ],
  doors: [{ to: 'hall', at: [door, 5.6], wide: 1.6, high: 2.5, leaves: 2, look: { color: OAK } }],
});
const services = {
  cut: 'x',
  at: [21.6], // align the washroom partition with the far side of the shaft
  parts: [
    { name: 'stairs', sides: { hall: 'open' }, floor: FLOOR },
    {
      name: 'washrooms',
      use: 'washroom',
      doors: [{ to: 'hall', at: [24.65, 5.6] }],
      floor: { surface: 'tile', colour: 0xd6d3cc },
      wall: { surface: 'tile', colour: 0xe9e7e2 },
    },
  ],
};
const middle = back => ({ cut: 'z', at: [13.4], parts: [services, back] });
const seminar = { name: 'seminar', use: 'seminarRoom', doors: [{ to: 'stairs', at: [13, 13.4], wide: 0.95 }] };

// One storey with the feet of two halls, and the one over it.
const lower = (signs, north) => ({
  height: 3.6,
  rooms: roomsTold(
    {
      cut: 'z',
      at: [5.6],
      parts: [
        north,
        {
          cut: 'x',
          at: [12.2, 27.6],
          parts: [lecture('west', 6.1, 10.8), middle(seminar), lecture('east', 33.7, 29)],
        },
      ],
    },
    {},
    { signs },
  ),
  stairs: UP,
});
const GALLERY = {
  name: 'hall',
  things: [LIFT_SIGN, { thing: 'noticeBoard', places: [[26.2, 5.52, Math.PI]], y: 1.04, wide: 1.65 }],
  sides: { void: 'open' },
  floor: FLOOR,
  walls: OAK_WALLS,
};
const HIGH_ROOM = {
  wall: PANELS,
  ceiling: { surface: 'panel', colour: 0xc9c7c2, high: 3 },
  lamps: { every: 3.2, size: 0.2 },
};
const over = (north, stairs) => ({
  height: 3.6,
  rooms: roomsTold(
    {
      cut: 'z',
      at: [5.6],
      parts: [
        north,
        {
          cut: 'x',
          at: [12.2, 27.6],
          parts: [
            { name: 'west', over: 'west', ...HIGH_ROOM },
            middle({ name: 'tutors', use: 'office', doors: [{ to: 'stairs', at: [13, 13.4], wide: 0.95 }] }),
            { name: 'east', over: 'east', ...HIGH_ROOM },
          ],
        },
      ],
    },
    {},
    { signs: {} },
  ),
  stairs,
});
const UP = [
  { area: [13.9, 6.9, 18.7, 12.1], up: '+z', turns: 1, wide: 2, surface: 'granite', colour: 0x6b645d, rail: { colour: 0x1d1d1d } },
];

/** Two lecture halls beside each other on the ground, and two over them, round a stair in the middle. */
export default {
  name: 'V',
  at: [59.9, 221.2],
  y: 11.3,
  turn: -0.0377,
  outline: [
    [0, 0],
    [0, 21.1],
    [39.8, 21.1],
    [39.8, 5.8],
    [39.95, 5.8], // the glass corner stands out a hand's breadth
    [39.95, -0.15],
    [33.2, -0.15],
    [33.2, 0],
  ],
  style: {
    ...LECTURES,
    called: {},
    floor: FLOOR,
    wall: WHITE,
    ceiling: { surface: 'paint', colour: 0xebeae6 },
    door: { color: 0x8a6a48 },
    rail: { high: 1, colour: 0x1d1d1d, hand: 0x1d1d1d },
  },
  front: {
    wall: { surface: 'render', colour: CREAM, wear: 0.08 },
    thick: 0.4,
    windows: { band: true, every: 3.2, sill: 1.1, head: 2.6, panes: [2, 1], frame: DARK },
    bands: { low: -0.25, high: 0.15, out: 0.04, surface: 'stone', colour: STONE },
    base: { high: 0.7, out: 0.05, surface: 'stone', colour: STONE },
    crown: { high: 0.6, out: 0.15, surface: 'concrete', colour: 0xa79c8c, kind: 'parapet' },
  },
  fronts: [
    // the ends are warm stone; the halls behind them are dark but for one window at the top of their back wall
    { near: [0, 12], wall: { surface: 'stone', colour: STONE, wear: 0.25 }, windows: null },
    { near: [39.8, 13], wall: { surface: 'stone', colour: STONE, wear: 0.25 }, windows: null },
    // Tall panes between the white piers of the foyer, below the office ribbons. Measured from the east end.
    {
      near: [18, 0],
      storeys: [0, 1],
      windows: {
        band: false,
        at: [8.6, 11.8, 15, 18.2, 21.4, 25.5, 28.5, 31.5],
        width: 2.72,
        sill: 0.14,
        head: 3.26,
        panes: [2, 2],
        frame: DARK,
      },
    },
    // the corner beside the door is glass from the ground to the roof
    { near: [36.6, -0.15], glazed: { across: 4, up: 2, frame: DARK } },
    { near: [39.95, 2.8], glazed: { across: 4, up: 2, frame: DARK } },
    { near: [20, 21.1], windows: null },
    { near: [20, 21.1], storeys: [1, 3], windows: { at: [6.1, 20, 33.7], width: 1.8, sill: 1.4, head: 2.8, frame: DARK } },
  ],
  lifts: [{ area: [19.4, 5.6, 21.6, 7.8], door: '-z', cabin: { walls: 'wood', wood: OAK, mirror: true } }],
  storeys: [
    lower(
      { west: 'V-01', east: 'V-02' },
      {
        cut: 'x',
        at: [9.4, 33.4],
        parts: [
          {
            name: 'cafe',
            use: 'cafe',
            sides: { hall: 'glass' },
            doors: [{ to: 'hall', wide: 1.6, leaves: 2, look: { panes: true } }],
          },
          {
            name: 'hall',
            walls: OAK_WALLS,
            sides: { corner: 'open' },
            doors: [
              {
                at: [29.4, 0],
                glazed: { wide: 6, high: 6.4, across: 5, up: [2.4, 1.6], frame: DARK },
                wide: 1.9,
                high: 2.4,
                leaves: 2,
                look: { color: DARK, panes: true },
                name: 'main',
              },
            ],
            things: [
              LIFT_SIGN,
              ...porterDesk([24.7, 2.45, 0], { color: OAK }),
              { thing: 'wallClock', places: [[23, 5.52, Math.PI]], y: 2.54 },
              { thing: 'paddedBench', wide: 1.85, places: [[26.55, 5, Math.PI]] },
              { thing: 'noticeBoard', places: [[26.55, 5.52, Math.PI]], y: 1.04, wide: 1.62 },
              {
                thing: 'wasteBin',
                places: [
                  [10.1, 0.83, 0],
                  [22, 0.8, 0],
                ],
                wide: 0.31,
                high: 0.64,
                color: 0x62402e,
              },
              // The ceiling is on the storey over the hall. Leave the lower lamps under the gallery.
              {
                thing: 'ceilingGrille',
                places: HIGH_BAYS.flatMap(x => [
                  [x, 0.67],
                  [x, 3],
                ]),
                wide: 3.1,
                deep: 0.14,
                y: 6.9,
              },
              {
                thing: 'shadeLamp',
                places: HIGH_BAYS.map(x => [x, 1.85, 0]),
                y: 6.9,
                shape: 'drum',
                twin: true,
                diffuser: true,
                wide: 0.94,
                high: 0.21,
                drop: 1.12,
                color: 0x9f7037,
                cord: 0x544433,
                light: 3.2,
              },
              { thing: 'doormat', places: [[29.4, 1.3, 0]] },
              // where one waits for the lecture before: high tables under the windows, what is on this week, the machines
              {
                thing: 'highTable',
                places: [
                  [13.4, 1.35, 0],
                  [16.6, 1.5, 0.4],
                  [19.8, 1.3, 0],
                ],
              },
              {
                thing: 'highStool',
                places: [
                  [12.6, 1.5, 1],
                  [14.2, 1.2, -1.2],
                  [15.8, 1.7, 0.6],
                  [17.3, 1.8, -2],
                  [20.6, 1.4, -1],
                ],
              },
              {
                thing: 'paperCup',
                places: [
                  [13.5, 1.25, 0],
                  [16.5, 1.65, 0],
                ],
                y: 1.05,
              },
              { thing: 'laptop', places: [[19.8, 1.3, 0]], y: 1.08 },
              { thing: 'standingNotices', places: [[31.65, 1.3, -0.56]] },
              { thing: 'drinksCabinet', places: [[31.25, 5.1, Math.PI]] },
              {
                thing: 'pottedPlant',
                places: [
                  [22.9, 0.95, 0],
                  [32.8, 5.1, 0],
                ],
              },
            ],
          },
          {
            name: 'corner',
            things: [
              {
                thing: 'footTable',
                places: [
                  [36.2, 1.8, 0],
                  [36.4, 4, 0],
                ],
              },
              {
                thing: 'tubChair',
                places: [
                  [35, 1.8, Math.PI / 2],
                  [37.4, 1.8, -Math.PI / 2],
                  [35.2, 4, Math.PI / 2],
                  [37.6, 4, -Math.PI / 2],
                ],
              },
            ],
          },
        ],
      },
    ),
    over(
      {
        cut: 'x',
        at: [9.4, 33.4],
        parts: [
          { name: 'reading', use: 'seminarRoom', doors: ['hall'] },
          { cut: 'z', at: [3.4], parts: [{ name: 'void', over: 'hall', lamps: null }, GALLERY] },
          { name: 'office', use: 'office', doors: ['hall'] },
        ],
      },
      UP,
    ),
    lower(
      { west: 'V-03', east: 'V-04' },
      {
        cut: 'x',
        at: [9.4, 33.4],
        parts: [
          { name: 'reading', use: 'seminarRoom', doors: ['hall'] },
          {
            name: 'hall',
            things: [
              LIFT_SIGN,
              {
                thing: 'paddedBench',
                places: [
                  [16, 1, 0],
                  [21, 1, 0],
                  [26, 1, 0],
                ],
              },
              { thing: 'noticeBoard', places: [[26.55, 5.52, Math.PI]], y: 1.04, wide: 1.62 },
            ],
          },
          { name: 'office', use: 'office', doors: ['hall'] },
        ],
      },
    ),
    over({
      cut: 'x',
      at: [9.4, 33.4],
      parts: [
        { name: 'reading', use: 'computerRoom', doors: ['hall'] },
        {
          name: 'hall',
          things: [
            LIFT_SIGN,
            {
              thing: 'paddedBench',
              places: [
                [16, 1, 0],
                [26, 1, 0],
              ],
            },
          ],
        },
        { name: 'office', use: 'office', doors: ['hall'] },
      ],
    }),
  ],
};

// The walk that goes from the door north to the next house: portals of concrete, a beam on two posts each, over red paving.
const WALK = { x: 29.4, wide: 3.4, posts: [-1.6, -3.4, -5.2, -7, -8.8] };

/** What stands outside it. */
export const around = {
  aprons: [
    {
      outline: [
        [24.4, 0],
        [39.8, 0],
        [39.8, -3.2],
        [24.4, -3.2],
      ],
      y: 0,
      surface: 'flags',
      colour: 0x9a948a,
    },
    {
      outline: [
        [WALK.x - 1.8, -3.2],
        [WALK.x + 1.8, -3.2],
        [WALK.x + 1.8, -9.6],
        [WALK.x - 1.8, -9.6],
      ],
      y: 0,
      surface: 'setts',
      colour: 0x8f5a48,
    },
  ],
  porches: WALK.posts.map(z => ({
    outline: [
      [WALK.x - WALK.wide / 2 - 0.3, z - 0.15],
      [WALK.x - WALK.wide / 2 - 0.3, z + 0.15],
      [WALK.x + WALK.wide / 2 + 0.3, z + 0.15],
      [WALK.x + WALK.wide / 2 + 0.3, z - 0.15],
    ],
    ...{ under: 2.9, thick: 0.35, surface: 'concrete', colour: 0xb4b1aa },
    piers: { places: [-1, 1].map(side => [WALK.x + (side * WALK.wide) / 2, z]), size: [0.28, 0.28], surface: 'concrete', colour: 0xb4b1aa },
  })),
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'street', eye: [56, 1.7, -14], look: [30, 6, 6] },
  { name: 'door', eye: [30.4, 1.7, -11.5], look: [29.4, 2.2, 0] },
  { name: 'back', eye: [-15, 1.7, 36], look: [16, 6, 14] },
  { name: 'hall', eye: [29.4, 1.7, 1.2], look: [18, 2.4, 4.4] },
  { name: 'lecture hall', eye: [35.5, 3.9, 17.6], look: [33.4, 1.2, 6] },
  { name: 'from the stage', eye: [30.5, 1.9, 8.2], look: [35.5, 2.6, 19] },
  { name: 'coffee house', eye: [8.7, 1.6, 4.7], look: [2, 1.1, 1.2] },
  { name: 'gallery', eye: [30.5, 5.3, 4.4], look: [24, 2, 0.5] },
  { name: 'out of the glass corner', eye: [35, 1.7, 4.8], look: [40, 1.6, -2] },
];

/** Its name over its roof and on the maps: `h`, metres over the ground at which it stands. */
export const place = {
  name: 'V · Derslikler',
  x: 79.5,
  z: 232.4,
  h: 18,
  desc: 'The lecture halls V-01 to V-04, two over two: eleven rows of long desks before a stage of oak.',
};

/** What the map and the pictures tell of it. */
export const known = [
  'outline (map)',
  'four storeys, 14 m, cream render, ribbon windows, warm stone blocks at the east end (pictures of 2014)',
  'the glazed double door in a dark frame in the north wall, 10 m from the east end, level with the ground, beside a glass corner',
  'the walk under concrete beams from the door north to the next house, over paving',
  'lecture halls V-01 to V-04 alike: eleven rows, long desks, folding seats of red-brown wood, a stage of oak planks, two pairs of sliding white boards, oak panels, a tall double door of oak beside the stage, one window at the top of the back wall',
  'the hall two storeys high with oak boards, drum lights, a gallery and lift, the coffee house',
];
/** What no source shows and is made up here. */
export const guessed = [
  'the south and the west wall',
  'which hall lies where, and 154 seats in each',
  'the position of the lift and porter, the stair, the washrooms, the seminar rooms, the offices and the room of computers',
  'the breadth of the walk, how many portals, their height',
  'the paving before the glass corner',
];
