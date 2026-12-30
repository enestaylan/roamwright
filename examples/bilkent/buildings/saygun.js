/**
 * The Ahmed Adnan Saygun centre with its café (OpenStreetMap way 423422475; map data © OpenStreetMap contributors, ODbL), in metres from its main door.
 * Known: outline, the west door under its grey awning, what stands in the café. Guessed: the side rooms and the storey under it, open to the east.
 *
 * @module
 */
const CREAM = 0xe6dcc4,
  GREY = 0x6a6d70;

/** A café with its side rooms over a room to practise in. */
export default {
  name: 'Ahmed Adnan Saygun Merkezi',
  at: [115.3, -104.6],
  y: -4.3,
  outline: [
    [3.7, 23.5],
    [20.6, 25.2],
    [23.7, -6.4],
    [8.2, -7.9],
    [8.6, -11.8],
    [1.1, -12.5],
    [-0.2, 1.6],
    [-1.3, 12],
    [4.8, 12.6],
  ],
  cellars: 1,
  style: {
    floor: { surface: 'tile', colour: 0x8d8f90 },
    wall: { surface: 'paint', colour: 0xe8e0d0 },
    ceiling: { surface: 'panel', colour: 0x3a3632, high: 3.5 },
    door: { color: 0x35302b },
  },
  storeys: [
    {
      height: 3.8,
      rooms: {
        cut: 'z',
        at: [-0.4, 13.6],
        parts: [
          { name: 'store', use: [{ thing: 'steelShelves', rows: [5, 3], along: [0.5, 0.5], aisle: 1.1 }], doors: ['practice'] },
          { name: 'practice', use: 'seminarRoom', doors: [{ to: 'passage', wide: 1.2, leaves: 2 }] },
          { name: 'passage', doors: [{ at: [20.9, 22.2], wide: 1.8, leaves: 2, name: 'east' }] },
        ],
      },
      stairs: [{ area: [15.1, 15, 20.3, 18.2], up: '+x', turns: 1, wide: 1.4 }],
    },
    {
      height: 4.4,
      rooms: {
        cut: 'x',
        at: [5.9],
        parts: [
          {
            cut: 'z',
            at: [-2.9, 6.6],
            parts: [
              { name: 'washroom', doors: ['entry'] },
              {
                name: 'entry',
                sides: { cafe: 'glass' },
                doors: [
                  { at: [0, 0], wide: 1.8, high: 2.4, leaves: 2, look: { color: 0x2a2624, panes: true }, name: 'main' },
                  { to: 'cafe', wide: 1.8, high: 2.4, leaves: 2, look: { panes: true } },
                ],
              },
              { name: 'office', use: 'office', doors: ['entry'] },
            ],
          },
          {
            cut: 'z',
            at: [13.6, 18.8],
            parts: [
              {
                name: 'cafe',
                sides: { galley: 'open' },
                use: [
                  { thing: 'table', along: [0.5, 0.45], rows: [6, 5], beside: 1, aisle: 1.5, seats: 'paddedChair', sides: 2 },
                  { thing: 'paddedBench', against: 'back', along: 0.5 },
                  { thing: 'paddedBench', against: 'back', along: 0.1 },
                ],
                style: { table: { wide: 1.2, deep: 0.8, wood: 0x7a4e2c }, paddedChair: { cloth: 0xf0eee8 } },
              },
              {
                name: 'galley',
                use: [
                  { thing: 'coldCounter', against: 'left', along: 0.4, off: 0.2 },
                  { thing: 'plainCounter', against: 'left', along: 0.9, off: 0.2, bears: [['till', 0, 0]] },
                  { thing: 'steelTable', against: 'back', along: 0.5 },
                ],
              },
              {
                name: 'pantry',
                use: [
                  { thing: 'refrigerator', against: 'back', along: 0.3 },
                  { thing: 'wireShelves', against: 'back', along: 0.7 },
                ],
                doors: ['galley'],
              },
            ],
          },
        ],
      },
    },
  ],
  front: {
    wall: { surface: 'metal', colour: CREAM },
    thick: 0.3,
    windows: { every: 4, width: 2.6, sill: 0.4, head: 3, panes: [2, 1], frame: 0x35302b },
    crown: { kind: 'eave', high: 0.3, out: 0.4, surface: 'metal', colour: GREY },
  },
  roof: { kind: 'flat', surface: 'metal', colour: GREY },
};

/** What stands before its doors. */
export const around = {
  services: { pipes: 0, boxes: 0, units: 0, hoods: 0, lights: 0, stairs: 0, seed: 61 },
  ramps: [{ from: [-2.1, 8.1], to: [-1.4, 1.4], y0: -0.3, y1: 0, width: 1.5, rail: { colour: GREY } }],
  things: [
    {
      thing: 'wallName',
      text: 'AHMED ADNAN SAYGUN MERKEZİ',
      high: 0.45,
      color: 0x4a4d50,
      y: 3.5,
      places: [[-0.12, 0, -Math.PI / 2 - 0.09]],
    },
    {
      thing: 'domeAwning',
      high: 2.6,
      color: GREY,
      places: [
        [-0.1, 0, -Math.PI / 2],
        [0.7, -7.9, -Math.PI / 2],
      ],
    },
  ],
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'street', eye: [-20, 1.7, 10], look: [4, 2.5, 0] },
  { name: 'door', eye: [-6, 1.7, 1], look: [0, 1.6, 0] },
  { name: 'cafe', eye: [7.5, 1.7, 11], look: [18, 1.2, -3] },
];

/** Drawn after the map and pictures of the place, each with its year where one is told. */
export const known = [
  'outline (map)',
  'cream boarded metal, two grey dome awnings, the west door of dark glass, a ramp with a grey rail',
  'grey tiles, wooden tables, chairs with white pads, arched wall lamps',
];
/** Nobody could look these up: mend them here when somebody has been there. */
export const guessed = [
  'floor at -4.3 m',
  'counter and pantry at the south, washroom and office at the west',
  'the storey under it with a room to practise in, open to the east',
];
