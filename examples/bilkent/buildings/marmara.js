/**
 * The Marmara canteen (OpenStreetMap way 266737081; map data © OpenStreetMap contributors, ODbL), in metres from its main door.
 * Known: outline, the two glass walls on the west, the upper room along the east front with its stair at the window. Guessed: the lower hall, the kitchen under it.
 *
 * @module
 */
const TRAVERTINE = 0xcdb793,
  WALNUT = 0x6a3324,
  STEEL = 0x8f969a,
  GLASS_WALL = { wide: 5, high: 6.6, across: 4, up: [2.4, 2.1, 2.1], frame: STEEL, doors: [0.125, 0.375, 0.625, 0.875] };

const TABLES = { table: { wide: 2.6, deep: 0.9, wood: WALNUT, legs: { shape: 'turned' } } };

// black and red chairs by turns at long tables, the dark bench along the side of the counters
const seats = (across, colour) => ({
  thing: 'table',
  along: [across, 0.5],
  rows: [6, 3],
  beside: 5.4,
  aisle: 1.3,
  seats: ['paddedChair', { cloth: colour }],
  sides: 2,
  told: { wide: 2.6 },
});
const UPPER_ROOM = [
  { thing: 'paddedBench', against: 'front', along: 0.35 },
  { thing: 'paddedBench', next: 0.1 },
  { thing: 'paddedBench', next: 0.1 },
  seats(0.4, 0x8e2222),
  seats(0.6, 0x24211f),
  { thing: 'trayTrolley', against: 'front', along: 0.98, off: 0.08 },
];

/** Two halls over a kitchen on falling ground, behind walls of glass. */
export default {
  name: 'Marmara Yemekhanesi',
  at: [116, -142.25],
  y: -7.4,
  outline: [
    [21.4, 12.75],
    [11.7, 15.15],
    [1.8, 2.85],
    [-1.8, -2.85],
    [1.1, -46.65],
    [1.7, -57.15],
    [22.1, -60.55],
  ],
  cellars: 1,
  style: {
    floor: { surface: 'stone', colour: 0x9c9a94 },
    wall: { surface: 'paint', colour: 0xe8e2d6 },
    ceiling: { surface: 'panel', colour: 0xe8e6e0 },
    rail: { kind: 'glass' },
  },
  storeys: [
    {
      name: 'kitchen',
      height: 3.6,
      rooms: {
        cut: 'x',
        at: [8],
        parts: [
          {
            cut: 'z',
            at: [-37.75, -31.75, -7.75],
            parts: [
              { name: 'plant', doors: [{ to: 'service', at: [6.7, -37.75] }] },
              { name: 'service', doors: [{ to: 'kitchen', wide: 1.4, leaves: 2, swings: 'both' }] },
              {
                name: 'store',
                use: [{ thing: 'wireShelves', rows: [6, 3], along: [0.5, 0.5], aisle: 1.1 }],
                doors: [{ to: 'kitchen', wide: 1.4, leaves: 2 }],
              },
              {
                name: 'coldStore',
                use: [
                  { thing: 'refrigerator', against: 'back', along: 0.2 },
                  { thing: 'refrigerator', against: 'back', along: 0.5 },
                ],
                doors: ['store'],
              },
            ],
          },
          {
            cut: 'z',
            at: [-43.75, -9.75],
            parts: [
              {
                name: 'delivery',
                doors: [
                  { at: [22, -51.75], wide: 2.4, leaves: 2 },
                  { to: 'kitchen', wide: 1.8, leaves: 2, swings: 'both' },
                ],
              },
              {
                name: 'kitchen',
                use: 'kitchen',
                floor: { surface: 'tile', colour: 0xb9b4a8 },
                wall: { surface: 'tile', colour: 0xe8e7e2 },
              },
              { name: 'staffRoom', use: 'waitingRoom', doors: ['kitchen'] },
            ],
          },
        ],
      },
      stairs: [{ area: [2, -37.6, 5, -33.1], up: '-z', turns: 1, wide: 1.3 }],
    },
    {
      name: 'lower hall',
      height: 4,
      rooms: {
        cut: 'x',
        at: [8],
        parts: [
          {
            cut: 'z',
            at: [-37.75, -31.75, -7.75],
            parts: [
              {
                name: 'northHall',
                doors: [
                  { at: [0.9, -43.15], glazed: GLASS_WALL, wide: 1.15, high: 2.3, leaves: 2, name: 'north' },
                  { to: 'lowerHall', wide: 2.4, high: 2.6, kind: 'open' },
                ],
                things: [{ thing: 'noticeBoard', places: [[7.7, -48.75, -Math.PI / 2]], y: 1.1 }],
              },
              { name: 'service', doors: [{ to: 'servery', at: [6.7, -31.75] }] },
              {
                name: 'servery',
                use: 'servery',
                sides: { lowerHall: 'open' },
                floor: { surface: 'tile', colour: 0xb9b4a8 },
                wall: { surface: 'tile', colour: 0xe8e7e2 },
              },
              {
                name: 'southHall',
                doors: [
                  { at: [0, 0], glazed: GLASS_WALL, wide: 1.15, high: 2.3, leaves: 2, name: 'main' },
                  { to: 'lowerHall', wide: 2.4, high: 2.6, kind: 'open' },
                ],
                columns: { at: [[4.5, 0.25]], round: true, wide: 0.6, surface: 'paint', colour: 0x1f3358 },
              },
            ],
          },
          { name: 'lowerHall', use: 'refectory', style: TABLES, columns: { every: [7, 8], wide: 0.45 } },
        ],
      },
      stairs: [
        { area: [2, -37.6, 5, -33.1], up: '-z', turns: 1, wide: 1.3 },
        { area: [17.4, -28.75, 20.6, -23.15], up: '-z', turns: 1, wide: 1.5 },
      ],
    },
    {
      name: 'upper room',
      height: 4,
      rooms: {
        cut: 'x',
        at: [8],
        parts: [
          {
            cut: 'z',
            at: [-37.75, -31.75, -7.75],
            parts: [
              { name: 'northVoid', over: 'northHall', sides: { quietRoom: 'glass' } },
              {
                name: 'service',
                doors: [
                  { to: 'upperRoom', at: [8, -34.75] },
                  { to: 'servery', at: [6.7, -31.75] },
                ],
              },
              { name: 'servery', use: 'servery', sides: { upperRoom: 'open' }, floor: { surface: 'tile', colour: 0xb9b4a8 } },
              { name: 'southVoid', over: 'southHall', sides: { upperRoom: 'open' } },
            ],
          },
          {
            cut: 'z',
            at: [-46.75],
            parts: [
              {
                name: 'quietRoom',
                use: 'refectory',
                style: TABLES,
                doors: [{ to: 'upperRoom', wide: 1.8, leaves: 2, look: { panes: true } }],
              },
              {
                name: 'upperRoom',
                use: UPPER_ROOM,
                style: { ...TABLES, paddedBench: { wide: 3 } },
                floor: { surface: 'stone', colour: 0x8d8c88 },
                ceiling: { surface: 'wood', colour: 0xb98a55 },
                things: [
                  {
                    thing: 'hoopLamp',
                    y: 3,
                    places: [
                      [15, -40.75, 0],
                      [15, -32.75, 0],
                      [15, -16.75, 0],
                      [15, -8.75, 0],
                      [15, -0.75, 0],
                      [15, 7.25, 0],
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    },
  ],
  front: {
    wall: { surface: 'stone', colour: TRAVERTINE },
    thick: 0.5,
    windows: { every: 4.5, width: 0.45, group: 3, gap: 0.45, sill: 0.5, head: 3, frame: 0x3c3a36 },
    crown: { kind: 'eave', high: 0.18, out: 0.35, surface: 'metal', colour: 0x8b9094 },
  },
  fronts: [
    {
      near: [21.8, -23.75],
      storeys: [1, 2],
      glazed: { across: 24, up: [1, 2.4], frame: 0x55595c },
      piers: { every: 6.4, width: 0.16, out: 0.7, surface: 'metal', colour: 0x9e2b22 },
    },
    { near: [21.8, -23.75], storeys: [0], windows: { every: 3.2, width: 1.6, sill: 1.6, head: 2.6 } },
  ],
  roof: { kind: 'flat', surface: 'stone', colour: 0x7a6552 },
};

/** What stands before its doors, for the land and the place; the plan has nothing of it. */
export const around = {
  flights: [{ from: [-5.8, -42.75], to: [0.4, -43.15], y0: -0.96, y1: 0, width: 7, steps: 6, colour: 0x4a4b4d }],
  aprons: [
    {
      outline: [
        [-6.5, 2.25],
        [-2.5, -4.25],
        [1.4, 2.45],
        [-2.8, 8.65],
      ],
      y: 0,
      surface: 'flags',
      colour: 0x4b5056,
    },
  ],
  planters: {
    places: [
      [-3.6, -6.15],
      [1.8, 5.65],
      [-0.4, -38.75],
      [-0.1, -47.75],
    ],
    size: [2.4, 0.9, 0.7],
    surface: 'stone',
    colour: TRAVERTINE,
    plant: 'spiral topiary',
    high: 1.9,
  },
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'street', eye: [-26, 1.7, 6], look: [0, 4, -12] },
  { name: 'door', eye: [-9, 1.7, 7], look: [0, 3, 0] },
  { name: 'north gate', eye: [-14, 0.8, -46], look: [1, 3, -43] },
  { name: 'hall', eye: [9.5, 1.7, 1], look: [15, 1.4, -28] },
  { name: 'upper room', eye: [15, 5.7, 5], look: [15, 5, -30] },
  { name: 'kitchen', eye: [10, -1.9, -12], look: [17, -2.6, -30] },
];

/** Drawn after the map and pictures of the place, each with its year where one is told. */
export const known = [
  'outline (map)',
  'two storeys, 8 m, honey travertine in courses, thin zinc eave, slots in groups, brown flat roof (street view 2014)',
  'two glass walls 5 x 7 m on the west with four double steel leaves each: the south one level on dark slate, the north one up six dark steps that narrow',
  'the dark blue round column',
  'upper room 50 x 14 m along the east: boards with roof lights, ring lamps of shavings 1.6 m, striped grey stone, long tables with turned legs, black and red chairs, dark bench, glass wall with red braces, servery on the west behind a low wall, stair well at the window',
];
/** Nobody could look these up: mend them here when somebody has been there. */
export const guessed = [
  'floor at -7.4 m, between the two doors of the land model',
  'the lower hall under the upper room, with a serving line of its own',
  'the kitchen, stores, staff room and delivery door in a storey under it, open to the east where the land falls',
  'the service stair',
  'the room apart at the north end',
  'red braces drawn as upright piers',
  'walls that lean outward: left plumb',
];
