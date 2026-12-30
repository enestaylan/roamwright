/**
 * FF at the two doors under the loggia. The long exhibition floor faces the steps.
 * The porter looks across the terrazzo from the other side.
 * @module
 */
import { placesOnArc } from 'roamwright/math/plane/arc-places.js';
const LEFT = Math.PI / 2,
  RIGHT = -LEFT,
  PILLAR = 0xb9cdb4;
/** Blue panels of the entrance hall. */
export const BLUE = 0x2f5f9a;
/** Dark frames of the glass doors. */
export const STEEL = 0x1d1e20;
/** Rough white ceiling throughout the building. */
export const ROUGH = { surface: 'render', colour: 0xebe9e3 };
/** Circulation floor. */
export const TERRAZZO = { surface: 'granite', colour: 0x66676a, wear: 0.15 };

/** On two floors the hall runs into the south wing, alongside the first room. */
export const EAST_WING = [
  [-7.8, 5.4],
  [-7.8, 29.8],
  [0.2, 29.8],
  [0.2, 23.6],
  [54.9, 23.6],
  [54.9, 5.4],
];

/** The edge of the upper floor turns out above the displays. */
export const OPENING = {
  inset: [
    [-5.6, 17.3],
    [-5.6, 27.6],
    [-1.55, 27.6],
    [-1.55, 21.2],
    ...placesOnArc({ middle: [0.15, 21.2], radius: 1.7, from: Math.PI, to: Math.PI * 1.5, count: 10 }),
    [0.15, 19.5],
    [0.15, 17.3],
  ],
  parts: [
    { name: 'well', over: 'hall', sides: { hall: 'open' }, wall: { dado: null, skirting: null } },
    { name: 'hall', floor: TERRAZZO },
  ],
};

const COLUMNS = {
  columns: {
    at: [
      [-5, 20.6],
      [0.4, 20.6],
      [2.6, 14.6],
      [2.6, 8.6],
    ],
    wide: 0.45,
    surface: 'paint',
    colour: PILLAR,
  },
};
/** The fittings common to the four halls. */
export const HALL = { ceiling: ROUGH, ...COLUMNS };
const SOUTH_WALL = [
    { thing: 'framedPicture', shows: 'fields', wide: 2.6, high: 1.7, broad: 0, mount: 0, y: 1.1, places: [[-2.8, 23.46, Math.PI]] },
    {
      thing: 'framedPicture',
      shows: 'poster',
      wide: 1.2,
      high: 1.7,
      broad: 0,
      mount: 0,
      y: 1.1,
      places: [
        [0.2, 23.46, Math.PI],
        [1.7, 23.46, Math.PI],
      ],
    },
  ],
  SIDE_WALL = [
    {
      thing: 'noticeBoard',
      wide: 1.8,
      y: 0.95,
      places: [[-7.66, 18.6, LEFT]],
    },
    { thing: 'noticeBoard', wide: 1.4, y: 0.95, places: [[-6.98, 17.65, 0]] },

    {
      thing: 'pottedPlant',
      wide: 0.5,
      places: [
        [8.4, 9.2, 0],
        [2, 22.9, 1],
      ],
    },

    { thing: 'wallClock', wide: 0.4, y: 3.2, places: [[1.654, 9.2, LEFT]] },
    { thing: 'sortingBins', places: [[4.4, 23.2, Math.PI]] },
  ];
/** Hang the pictures on the floors where the south wall is whole. */
export const HUNG = [
  ...SOUTH_WALL,
  ...SIDE_WALL,
  { thing: 'radiator', places: [[1.614, 9, LEFT]] },
  { thing: 'extinguisher', cabinet: true, places: [[-7.66, 23, LEFT]] },
];
/** On the wall that is glass before the coffee house. */
export const PLANS = {
  thing: 'framedPicture',
  shows: 'plan',
  wide: 0.84,
  high: 1.18,
  broad: 0,
  mount: 0,
  y: 1,
  places: [10.6, 11.6, 12.6].map(z => [8.86, z, RIGHT]),
};

// The dark inner strip is narrower than the outer band. All three fields meet flush.
const STONE = { surface: 'flags', seed: 45, colour: 0xddc7ac, wear: 0.11 };
const FLOOR = {
  ...TERRAZZO,
  patches: [
    {
      ...STONE,
      outline: [
        [-7.8, 17.3],
        [-7.8, 29.8],
        [0.2, 29.8],
        [0.2, 17.3],
      ],
    },
    ...[18.05, 23.9].flatMap(z => [
      {
        ...STONE,
        colour: 0x704339,
        outline: [
          [-5.68, z],
          [-5.68, z + 5.4],
          [-0.44, z + 5.4],
          [-0.44, z],
        ],
      },
      {
        ...STONE,
        colour: 0x352f30,
        outline: [
          [-5.43, z + 0.25],
          [-5.43, z + 5.15],
          [-0.69, z + 5.15],
          [-0.69, z + 0.25],
        ],
      },
      {
        ...STONE,
        outline: [
          [-5.28, z + 0.4],
          [-5.28, z + 5],
          [-0.84, z + 5],
          [-0.84, z + 0.4],
        ],
      },
    ]),
  ],
};
// Fluted shafts on square stone pedestals, alongside the exhibition panels.
const BASES = [
  [-6.08, 18.55, 0],
  [-6.08, 23.7, 0],
  [-6.08, 28.9, 0],
];
const BY_GALLERY = [
  { thing: 'radiator', places: [[1.654, 8.8, LEFT]] },
  { thing: 'extinguisher', cabinet: true, places: [[-7.66, 23.85, LEFT]] },
  { thing: 'plinth', wide: 0.78, high: 1.64, foot: 0.08, of: 'stone', color: 0xbba791, places: BASES },
  { thing: 'plinth', bars: true, wide: 0.84, high: 0.08, foot: 0, y: 1.64, of: 'stone', color: 0xddcfc4, places: BASES },
  {
    thing: 'column',
    bars: true,
    y: 1.72,
    column: { high: 2.08, wide: 0.55, drum: 3, base: 0, capital: 0, narrows: 0, founded: 0, flutes: 20, stone: 0xeee9df },
    places: BASES,
  },
];
const SUPPORTS = {
  ...COLUMNS.columns,
  at: [
    [0.98, 20.6],
    [2.6, 15.78],
    [2.6, 8.6],
  ],
};
/** The floor shared by exhibitions and the way from the steps to the studios. */
export const ENTRANCE = {
  ...HALL,
  floor: FLOOR,
  columns: SUPPORTS,
  things: [
    ...SIDE_WALL,
    ...BY_GALLERY,
    {
      thing: 'wallGlobe',
      y: 3.15,
      places: [
        [-4.42, 17.65, 0],
        [-1.58, 17.65, 0],
        [-1.44, 29.72, Math.PI],
      ],
    },
    { thing: 'hungScreen', before: { shows: 'plan' }, behind: { shows: 'elevation' }, places: [[-7.2, 26.1, LEFT]] },
    { thing: 'hungScreen', leaves: 2, before: { shows: 'sketch' }, places: [[-0.23, 22.08, RIGHT]] },
    // the porter’s desk of wood at the side of the doors, with what is on it
    { thing: 'receptionDesk', color: 0x8a5c38, places: [[7.4, 14.9, RIGHT]] },
    { thing: 'monitor', y: 0.74, places: [[7.55, 14.2, LEFT]] },
    { thing: 'papers', y: 0.74, places: [[7.5, 15.2, 0.3]] },
    { thing: 'deskPhone', y: 0.74, places: [[7.6, 15.7, LEFT]] },
    { thing: 'teaGlass', y: 0.74, places: [[7.5, 14.7, 0]] },
    { thing: 'swivelChair', places: [[8.3, 14.9, RIGHT]] },
    {
      thing: 'doormat',
      wide: 1.8,
      places: [
        [2.6, 13, LEFT],
        [-3, 18.6, 0],
      ],
    },
    {
      thing: 'standingNotices',
      board: { roofed: false, of: 'iron', frame: 0x8e9499 },
      places: [
        [3.84, 8.3, 0.6],
        [-7.28, 22.43, LEFT],
      ],
    },
    { thing: 'paddedBench', places: [[-0.26, 27.55, RIGHT]] },
    { thing: 'dayPack', places: [[-0.3, 29.39, 2.9]] },
    { thing: 'wallScreen', y: 1.6, screen: { shows: 'chart' }, places: [[7.5, 5.55, 0]] },
    // work of the last jury on plinths before the wall of blue panels
    {
      thing: 'plinth',
      places: [
        [2.4, 6.3, 0],
        [3.7, 6.2, 0.3],
      ],
    },
    { thing: 'scrollRack', places: [[1.824, 7.4, LEFT]] },
  ],
  walls: [{ near: [5, 5.4], surface: 'panel', colour: BLUE }],
  doors: [
    {
      at: [-3, 17.3],
      glazed: { wide: 2, high: 7.7, across: 2, up: [2.3, 1.35, 1.35, 1.35, 1.35], frame: STEEL },
      wide: 1.8,
      high: 2.3,
      leaves: 2,
      look: { color: STEEL, panes: true },
      name: 'main',
    },
    {
      at: [1.3, 13],
      glazed: { wide: 6, high: 3, across: 6, frame: STEEL, doors: [0.3, 0.7] },
      wide: 1.8,
      high: 2.3,
      leaves: 2,
      look: { color: STEEL, panes: true },
      name: 'north',
    },
  ],
};

/** The walk back to the studios round the open hall. */
export const LANDING = {
  ...HALL,
  columns: SUPPORTS,
  things: [
    ...SIDE_WALL,
    ...BY_GALLERY,
    PLANS,
    {
      thing: 'hungScreen',
      before: { shows: 'elevation' },
      behind: { shows: 'plan' },
      places: [[6.4, 12, 0]],
    },
    { thing: 'paddedBench', places: [[1.929, 11.4, Math.PI / 2]] },
  ],
  doors: [{ at: [1.3, 7.2], wide: 1.6, high: 2.3, leaves: 2, look: { color: STEEL, panes: true }, name: 'balcony' }],
};
