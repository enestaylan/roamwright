/**
 * Art, design and architecture, FD (OpenStreetMap way 195626532; map data © OpenStreetMap contributors, ODbL), in the frame the four houses round the column court
 * share. Known: outline, the glass wall two storeys high with its door under the overhang on the court, the door in the south-east, two doors on the upper level on the
 * north side and the east, side doors on the south and the west, a café. Guessed: the walls within.
 *
 * @module
 */
import { assignment, CLEARED, DISPLAY, DRAWING, paintingStudio } from '../data/drawing-studios.js';
import { roomsTold } from 'roamwright/geometry/premises/rooms-told.js';
import { underStairs } from 'roamwright/geometry/premises/art-school-dressing.js';
import { STUDIOS, STUDIO_PASSAGE } from '../dress.js';

const CREAM = 0xe3dfcf,
  BLACK = 0x1c1c1e,
  STEEL = { color: BLACK, panes: true };

const GREY = { surface: 'granite', colour: 0x8b8984, wear: 0.1 },
  WOOD = { surface: 'wood', colour: 0xa07c56, wear: 0.25 };

const STAIRS = [
  { area: [9.4, 12.4, 13.5, 15.8], up: '-x', turns: 1, wide: 1.6, surface: 'granite', colour: 0x77756f, rail: { colour: BLACK } },
  { area: [43.6, 51.8, 47, 57.2], up: '+z', turns: 1, wide: 1.5, surface: 'granite', colour: 0x77756f, rail: { colour: BLACK } },
];

// The walls of a storey, alike in all four; `sign` is a door's number.
const door = (to, sign, more = {}) => [{ to, along: 0.3, wide: 1.1, sign, ...more }];
const WALLS = {
  cut: 'z',
  at: [16.5, 30.7],
  parts: [
    {
      cut: 'x',
      at: [9, 16.3],
      parts: [
        { name: 'north1', doors: [{ to: 'hall', at: [9, 10.6], wide: 1.1, sign: 1 }] },
        { name: 'hall', ...STUDIO_PASSAGE, sides: { spine: 'open' }, floor: GREY },
        { name: 'north2', doors: door('hall', 2) },
      ],
    },
    {
      cut: 'x',
      at: [13.5, 16.3],
      parts: [
        { name: 'west', doors: door('spine', 3) },
        { name: 'spine', ...STUDIO_PASSAGE, sides: { cross: 'open' }, floor: GREY },
        {
          cut: 'z',
          at: [23.6],
          parts: [
            { name: 'east1', doors: door('spine', 4) },
            { name: 'east2', doors: door('spine', 5) },
          ],
        },
      ],
    },
    {
      cut: 'x',
      at: [28.2],
      parts: [
        {
          cut: 'z',
          at: [33.6],
          parts: [
            { name: 'cross', ...STUDIO_PASSAGE, sides: { link: 'open', way: 'open' }, floor: GREY },
            {
              cut: 'x',
              at: [15.8, 18.6],
              parts: [
                {
                  cut: 'z',
                  at: [42.4],
                  parts: [
                    { name: 'south1', doors: door('way', 11, { along: 0.75 }) },
                    { name: 'south2', doors: [{ to: 'way', at: [15.8, 43.6], wide: 1.1, sign: 12 }] },
                  ],
                },
                { name: 'way', ...STUDIO_PASSAGE, floor: GREY },
                {
                  cut: 'z',
                  at: [43.9],
                  parts: [
                    { name: 'south3', doors: door('way', 13, { wide: 1.6, leaves: 2 }) },
                    { name: 'south4', doors: door('way', 14) },
                  ],
                },
              ],
            },
          ],
        },
        {
          cut: 'z',
          at: [42.9, 45.9],
          parts: [
            {
              cut: 'x',
              at: [34],
              parts: [
                { name: 'link', ...STUDIO_PASSAGE, sides: { corridor: 'open' }, floor: GREY },
                { name: 'far1', doors: door('corridor', 21) },
              ],
            },
            { name: 'corridor', ...STUDIO_PASSAGE, sides: { farStairs: 'open' }, floor: GREY },
            {
              cut: 'x',
              at: [35.6, 42.2],
              parts: [
                { name: 'far2', doors: door('corridor', 22) },
                { name: 'far3', doors: door('corridor', 23) },
                { name: 'farStairs', ...STUDIO_PASSAGE, floor: GREY },
              ],
            },
          ],
        },
      ],
    },
  ],
};
const STOREY = { height: 3.7, stairs: STAIRS };

const office = { use: 'office' },
  seminar = { use: 'seminarRoom' },
  WASHROOM = {
    use: 'washroom',
    floor: { surface: 'tile', colour: 0xa9aaa6 },
    wall: { surface: 'tile', colour: 0xe4e4e0, dado: null, skirting: null },
  };

/** The house as a plan. */
export default {
  name: 'Güzel Sanatlar, Tasarım ve Mimarlık Fakültesi (FD)',
  at: [0, 280],
  y: 12.5,
  turn: -0.0349,
  outline: [
    [2.2, 5.2],
    [10.4, 5.2],
    [10.4, 7.3],
    [13.6, 7.3],
    [13.6, 5],
    [22.3, 5],
    [22.3, 30.7],
    [32.2, 30.7],
    [32.2, 42.9],
    [38.2, 42.9],
    [38.2, 33.9],
    [48.7, 33.9],
    [48.7, 58.5],
    [28.2, 58.5],
    [28.2, 43.9],
    [23.4, 43.9],
    [23.4, 50.2],
    [8.3, 50.2],
    [8.3, 35.4],
    [13.5, 35.4],
    [13.5, 20.6],
    [9.4, 20.6],
    [9.4, 24.2],
    [2.5, 24.2],
    [2.5, 16.9],
    [4.7, 16.9],
    [4.7, 12.7],
    [2.2, 12.7],
  ],
  style: {
    ...STUDIOS,
    things: { artSeed: 4 },
    floor: WOOD,
    wall: {
      surface: 'paint',
      colour: 0xe9e7de,
      wear: 0.25,
      dado: { high: 1.05, colour: 0xc9b48f, wear: 0.25, line: { colour: 0x7a5534 } },
      skirting: { colour: 0x4a3a2c },
      casing: { colour: 0x9a6b3e },
    },
    ceiling: { surface: 'concrete', colour: 0xb9b6ae },
    door: { color: 0x9a6b3e },
    rail: { high: 1, colour: BLACK, hand: 0x9a6b3e },
  },
  front: {
    wall: { surface: 'render', colour: CREAM, wear: 0.08 },
    windows: { every: 2.9, width: 0.85, group: 2, gap: 0.2, sill: 0.7, head: 2.9, panes: [1, 2], frame: BLACK },
    // The lip of the render runs below the deck where it meets the wall.
    bands: { low: -0.045, high: -0.015, out: 0.012, surface: 'render', colour: 0xaaa285, storeys: [1, 2, 3] },
    crown: { high: 0.5, out: 0.8, surface: 'metal', colour: 0x54463c, kind: 'eave' },
  },
  roof: { kind: 'pitched', parts: 'wings', slope: 0.28, eave: 0.7, surface: 'pantiles', colour: 0xa4553c, gutter: true },
  fronts: [
    // The glass in the west recess looks into the gallery. The entrance is round the corner on the court.
    { near: [2.2, 9], windows: null },
    {
      near: [2.2, 9],
      storeys: [1],
      margin: 0.28,
      windows: { band: true, every: 1.2, sill: 0.94, head: 2.75, panes: [1, 1], frame: BLACK },
    },
    { near: [2.5, 20.5], windows: null },
    { near: [4.7, 15], storeys: [0], glazed: { across: 4, up: 2, frame: BLACK } },
    { near: [3.45, 12.7], storeys: [0], glazed: { across: 2, up: 2, frame: BLACK } },
  ],
  storeys: [
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          hall: {
            doors: [
              {
                at: [12, 7.3],
                glazed: { wide: 2.8, high: 6.4, across: [1, 2, 1], up: [2.3, 1.4, 1.4, 1.3], frame: BLACK },
                wide: 1.4,
                high: 2.3,
                leaves: 2,
                look: STEEL,
                name: 'main',
              },
            ],
            things: [
              { thing: 'doormat', places: [[12, 8.7, 0]] },
              { thing: 'noticeBoard', y: 0.9, places: [[9.13, 13.6, Math.PI / 2]] },
              {
                thing: 'framedPicture',
                shows: 'poster',
                wide: 1.1,
                high: 1.6,
                broad: 0,
                mount: 0,
                y: 1.1,
                places: [
                  [16.18, 9.8, -Math.PI / 2],
                  [16.18, 11.2, -Math.PI / 2],
                ],
              },
              { thing: 'standingNotices', board: { roofed: false, of: 'iron', frame: 0x8e9499 }, places: [[10.2, 11.6, 0.9]] },
              { thing: 'pottedPlant', wide: 0.5, places: [[15.5, 15.6, 0]] },
            ],
          },
          north1: { use: 'gallery', floor: WOOD },
          north2: office,
          west: office,
          east1: seminar,
          east2: { use: 'computerRoom' },
          south1: {
            ...{ use: 'workshop' },
            doors: [...door('way', 11, { along: 0.75 }), { at: [11.6, 35.4], wide: 1, leaves: 1, name: 'west' }],
          },
          south2: { use: 'printShop' },
          south3: {
            ...{ use: 'workshop' },
            doors: [...door('way', 13, { wide: 1.6, leaves: 2 }), { at: [25.8, 43.9], wide: 1, leaves: 1, name: 'south' }],
          },
          south4: WASHROOM,
          far1: { use: 'cafe', floor: GREY, sides: { corridor: 'glass' } },
          far2: assignment(DRAWING, 'line'),
          farStairs: { things: underStairs([45.3, 56.5], Math.PI / 2) },
          far3: { use: 'supplyRoom' },
          corridor: { doors: [{ at: [35.2, 42.9], wide: 1.8, leaves: 2, look: STEEL, name: 'south-east' }] },
        },
        { signs: 'FD-0' },
      ),
    },
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          hall: { things: [{ thing: 'plinth', places: [[14.8, 10, 0]] }] },
          north1: office,
          north2: office,
          west: seminar,
          east1: seminar,
          east2: assignment(DISPLAY, 'layout'),
          south1: { use: 'textileStudio' },
          south2: assignment(DRAWING, 'landscape'),
          south3: assignment(CLEARED, 'colour'),
          south4: WASHROOM,
          far1: assignment(DRAWING, 'site'),
          far2: { use: 'textileStudio' },
          far3: office,
          cross: { doors: [{ at: [26, 30.7], wide: 1.6, leaves: 2, look: STEEL, name: 'upper north' }] },
          farStairs: { doors: [{ at: [48.7, 49.6], wide: 1.6, leaves: 2, look: STEEL, name: 'upper east' }] },
        },
        { signs: 'FD-1' },
      ),
    },
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          north1: office,
          north2: office,
          west: seminar,
          east1: { use: 'printShop' },
          east2: assignment(DRAWING, 'mass'),
          south1: { use: 'computerRoom' },
          south2: assignment(DRAWING, 'section'),
          south3: assignment(DRAWING, 'line'),
          south4: WASHROOM,
          far1: { use: 'textileStudio' },
          far2: assignment(DRAWING, 'colour'),
          far3: office,
        },
        { signs: 'FD-2' },
      ),
    },
    {
      height: 3.7,
      rooms: roomsTold(
        WALLS,
        {
          north1: office,
          north2: office,
          west: office,
          east1: assignment(DRAWING, 'layout'),
          east2: assignment(DRAWING, 'line'),
          south1: paintingStudio('fields', 'ochre'),
          south2: paintingStudio('figure', 'slate'),
          south3: assignment(DRAWING, 'mass'),
          south4: WASHROOM,
          far1: { use: 'gallery' },
          far2: assignment(DRAWING, 'landscape'),
          far3: office,
        },
        { signs: 'FD-3' },
      ),
    },
  ],
};

// The clipped lawn stops short of the paved way along the glass (south-middle 29).
const TURF = -0.12,
  LEAVES = { leaf: [0x7d9044, 0x98a950, 0x697f39, 0xa2af65], long: 0.19, full: 0.52, mottled: 0.19 };

const STEPS = { surface: 'concrete', colour: 0xb7b2a6 };
const WEST_RECESS = [
  [2.2, 12.7],
  [4.7, 12.7],
  [4.7, 16.9],
  [2.2, 16.9],
];

/** The north entrance on three white columns, the covered west recess and the steps to the sunken yards and upper doors. */
export const around = {
  services: { pipes: 14, boxes: 0.04, seed: 14 },
  aprons: [
    // The short path from the top step to the upper door runs on the landing. The turf below stays at the foot of the flight.
    {
      outline: [
        [23.7, 27.3],
        [29.6, 27.3],
        [32.2, 28.6],
        [32.2, 30.7],
        [23.7, 30.7],
      ],
      y: 1.1,
      surface: 'grass',
      colour: 0x647447,
    },
    {
      outline: [
        [-6.6, 7.1],
        [0.15, 7.1],
        [0.15, 21.8],
        [-6.6, 21.8],
      ],
      y: TURF,
      surface: 'grass',
      colour: 0x647447,
      wear: 0.25,
    },
    {
      outline: [
        [0.15, 12.7],
        [2.2, 12.7],
        [2.2, 16.9],
        [2.5, 16.9],
        [2.5, 22],
        [0.15, 22],
      ],
      y: 0,
      surface: 'flags',
      colour: 0xcac7be,
    },
    {
      outline: WEST_RECESS,
      y: 0,
      surface: 'flags',
      colour: 0xcac7be,
    },
    {
      outline: [
        [7.4, 1.8],
        [16.4, 1.8],
        [16.4, 5],
        [13.6, 5],
        [13.6, 7.3],
        [10.4, 7.3],
        [10.4, 5.2],
        [7.4, 5.2],
      ],
      y: 0,
      surface: 'stone',
      colour: 0xcbbfa6,
    },
    {
      outline: [
        [32.2, 33.4],
        [38.2, 33.4],
        [38.2, 42.9],
        [32.2, 42.9],
      ],
      y: 0,
      surface: 'flags',
      colour: 0xaaa498,
    },
    {
      outline: [
        [23.4, 43.9],
        [28.2, 43.9],
        [28.2, 45.8],
        [23.4, 45.8],
      ],
      y: 0,
      surface: 'flags',
      colour: 0xaaa498,
    },
    {
      outline: [
        [9.6, 33.6],
        [13.5, 33.6],
        [13.5, 35.4],
        [9.6, 35.4],
      ],
      y: 0,
      surface: 'flags',
      colour: 0xaaa498,
    },
  ],
  flights: [
    {
      from: [11.9, 1.1],
      to: [11.9, 1.8],
      y0: -0.3,
      y1: 0,
      width: 9,
      steps: 2,
      surface: 'stone',
      colour: 0xcbbfa6,
      rail: { colour: BLACK },
    },
    { from: [35.2, 31], to: [35.2, 33.4], y0: 1.1, y1: 0, width: 5.8, steps: 7, ...STEPS, rail: { at: [0, 1], colour: BLACK } },
    { from: [25.8, 48], to: [25.8, 45.8], y0: 1.1, y1: 0, width: 2.6, steps: 7, ...STEPS, rail: { at: [0, 1], colour: BLACK } },
    {
      from: [33.6, 29.5],
      to: [27.6, 29.5],
      y0: 1.1,
      y1: 3.7,
      width: 1.76,
      steps: 16,
      ...STEPS,
      cheeks: { ...STEPS, width: 0.12, rise: 0.09 },
      rail: { at: [0, 1], bars: 2, colour: BLACK },
    },
    { from: [53.8, 49.6], to: [50.4, 49.6], y0: 2.1, y1: 3.7, width: 2.6, steps: 10, ...STEPS, rail: { at: [0, 1], colour: BLACK } },
  ],
  decks: [
    {
      outline: [
        [24, 28.6],
        [27.6, 28.6],
        [27.6, 30.7],
        [24, 30.7],
      ],
      y: 3.7,
      thick: 3.2,
      ...STEPS,
      rail: { colour: BLACK },
      open: [
        [26, 30.7],
        [27.6, 29.5],
      ],
    },
    {
      outline: [
        [48.7, 48],
        [50.4, 48],
        [50.4, 51.2],
        [48.7, 51.2],
      ],
      y: 3.7,
      thick: 2.2,
      ...STEPS,
      rail: { colour: BLACK },
      open: [
        [48.7, 49.6],
        [50.4, 49.6],
      ],
    },
  ],
  porches: [
    {
      outline: WEST_RECESS,
      under: 3.33,
      thick: 0.37,
      surface: 'render',
      colour: CREAM,
      piers: {
        places: [
          [2.55, 13.12],
          [2.55, 16.48],
        ],
        size: [0.23, 0.23],
        round: true,
        surface: 'paint',
        colour: 0xe9e7e1,
      },
    },
    {
      outline: [
        [7.2, 1.9],
        [16.6, 1.9],
        [16.6, 5],
        [13.6, 5],
        [13.6, 7.25],
        [10.4, 7.25],
        [10.4, 5.15],
        [7.2, 5.15],
      ],
      under: 6.7,
      thick: 0.7,
      surface: 'render',
      colour: CREAM,
      piers: {
        places: [
          [7.8, 2.4],
          [10.2, 2.4],
          [15.9, 2.4],
        ],
        size: [0.45, 0.45],
        round: true,
        surface: 'paint',
        colour: 0xe9e7e1,
      },
    },
  ],
  things: [
    { thing: 'wallName', text: 'FD', high: 0.62, y: 6.74, places: [[8.6, 1.86, Math.PI]], color: BLACK },
    {
      thing: 'lowWall',
      of: 'stone',
      color: 0xbcb7b4,
      kick: 0,
      coping: 0,
      ease: 0.032,
      wide: 11.6,
      deep: 0.24,
      high: 0.92,
      y: TURF - 0.32,
      places: [[-6.6, 15.9, Math.PI / 2]],
    },
    {
      thing: 'leafTree',
      y: TURF,
      clear: 0.53,
      reach: 0.94,
      roots: 2,
      trunk: { bends: 0.22, bark: 0x776e60 },
      limbs: { forks: 2, bends: 0.48 },
      leaves: { ...LEAVES, on: 'limbs.tips', wide: 1.12, high: 0.84 },
      crown: { ...LEAVES, wide: 1.36 },
      places: [
        { x: -1.85, z: 8.15, high: 5.7, thick: 0.14, boughs: 9 },
        { x: -4.93, z: 10.28, high: 4.9, thick: 0.09, boughs: 7 },
        { x: -2.85, z: 11.89, high: 6.1, thick: 0.19, boughs: 11 },
        { x: -5.48, z: 14.71, high: 4.7, thick: 0.1, boughs: 6 },
        { x: -3.55, z: 16.52, high: 6.5, thick: 0.21, boughs: 12 },
        { x: -1.94, z: 19.12, high: 5.9, thick: 0.15, boughs: 10 },
        { x: -5.24, z: 20.4, high: 5.3, thick: 0.12, boughs: 8 },
      ],
    },
  ],
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'column court', eye: [22, 1.4, -14], look: [12, 4, 6] },
  { name: 'door', eye: [14.4, 1.5, -3.4], look: [11.8, 2.4, 7] },
  { name: 'sunk yard', eye: [37.4, 2.9, 28], look: [35, 0.8, 42] },
  { name: 'hall', eye: [12.6, 1.7, 8.4], look: [11, 1.5, 15] },
  { name: 'workshop', eye: [15, 1.7, 41.5], look: [9, 0.9, 35] },
  { name: 'coffee house', eye: [39.4, 1.6, 35], look: [47, 1.1, 41] },
  { name: 'painting studio', eye: [15, 12.8, 41.5], look: [9, 12, 35] },
];

/** Its name over its roof and on the maps: `h`, metres over the ground at which it stands. */
export const place = {
  name: 'FD · Güzel Sanatlar, Tasarım ve Mimarlık Fakültesi',
  x: 18.9,
  z: 310.7,
  h: 18,
  desc: 'Architecture: workshops below, drawing rooms above, a glass door two storeys high.',
};

/** What the map and the pictures tell of it. */
export const known = [
  'outline (map)',
  'the door under a roof on three white columns: a wall of glass two storeys high in black frames, a double leaf 1.8 m wide and 2.3 m high, a step of travertine, the letters FD',
  'a second main door on the east side, two doors on the storey above, two side doors; two flights of seven steps on the south (map)',
];
/** What no source shows and is made up here. */
export const guessed = [
  'the walls within and what most rooms are',
  'the yards before the sunk doors, the steps up to the upper doors',
  'the species and positions of the young trees on the west lawn',
  'the windows on the yards and the extent of the glazing under the west overhang',
];
/** Who is where at which hours of a working day in term: `{ storey, room, does, hours, people }`, `people` at the fullest; `outside` is what stands around the house. */
export const life = [
  { storey: 0, room: 'north1', does: 'the year’s work on the walls: they walk along it and talk', hours: [[10, 18]], people: 5 },
  { storey: 0, room: 'hall', does: 'they come in by the high glass door, stop at the notices', hours: [[8.3, 22]], people: 5 },
  {
    storey: 0,
    room: 'south1',
    does: 'models of houses are built at the benches',
    hours: [
      [9.67, 12.5],
      [13.67, 20],
    ],
    people: 9,
  },
  {
    storey: 0,
    room: 'south2',
    does: 'one saws, one drills, one looks on',
    hours: [
      [10, 12.5],
      [14, 18],
    ],
    people: 4,
  },
  { storey: 0, room: 'far1', does: 'a coffee and a talk on the way to the next hour', hours: [[8.5, 18]], people: 12 },
  {
    storey: 0,
    room: 'east2',
    does: 'plans are drawn at the computers',
    hours: [
      [8.67, 12.5],
      [13.67, 22],
    ],
    people: 12,
  },
  {
    storey: 1,
    room: 'south1',
    does: 'a class of architecture: each at a table, a jury goes along the boards',
    hours: [
      [9.67, 12.5],
      [13.67, 17.5],
    ],
    people: 16,
  },
  { storey: 2, room: 'south2', does: 'drawing far into the night', hours: [[13.67, 24]], people: 8 },
  {
    storey: 3,
    room: 'south1',
    does: 'painting at the easels',
    hours: [
      [9.67, 12.5],
      [14, 18],
    ],
    people: 9,
  },
  {
    storey: 1,
    room: 'west',
    does: 'a seminar',
    hours: [
      [9.67, 11.5],
      [14.67, 16.5],
    ],
    people: 8,
  },
];
