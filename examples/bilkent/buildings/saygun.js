/**
 * The Ahmed Adnan Saygun centre with its café (OpenStreetMap way 423422475; map data © OpenStreetMap contributors, ODbL), in metres from its main door.
 * Known: outline, the west door under its grey awning, what stands in the café. Guessed: the side rooms, and the storey under it with its hall, open to the east.
 *
 * @module
 */
import { hung as FLAG } from '../flags.js';

const CREAM = 0xe6dcc4,
  GREY = 0x6a6d70,
  [EAST, WEST, NORTH] = [Math.PI / 2, -Math.PI / 2, Math.PI],
  STAGE = 0.6, // metres over the floor of the hall
  STAGE_END = 5;

// The hall, by the pictures of the concert hall that bears the same name: honey oak laid in strips, cream walls with battens along them, a ceiling in broad
// bands with round lamps, and a low stage with a side of red brown.
const HALL = {
  floor: { surface: 'wood', colour: 0xb9824c, wear: 0.25 },
  wall: { surface: 'paint', colour: 0xece3cf, wear: 0.15, skirting: { high: 0.12, colour: 0x2f2a27 }, lines: { from: 0.95, every: 0.52, many: 5, high: 0.03, out: 0.022, colour: 0xded3bb } }, // prettier-ignore
  ceiling: { surface: 'paint', colour: 0xd9ccb4, high: 3.6, boards: { wide: 1.15, gap: 0.16, drop: 0.09, long: 40, surface: 'paint', colour: 0xefe6d4, behind: 0xc9baa0, along: [0, 1] } }, // prettier-ignore
  lamps: { every: 2.1, size: 0.22, rim: { out: 0.035, deep: 0.03, colour: 0x4a4642 }, colour: 0xffe7c2 },
};

const onStage = (thing, places, told) => ({ thing, y: STAGE, places, ...told });
// The audience in two blocks, a way between them.
const ACROSS_AISLE = [1.9, 2.5, 3.1, 3.7, 4.3, 4.9, 5.5, 7.5, 8.1, 8.7, 9.3, 9.9, 10.5, 11.1];
const SEATS = Array.from({ length: 11 }, (_, row) => ACROSS_AISLE.map(z => [8.2 + row * 0.98, z, WEST])).flat();
const CONCERT = [
  onStage('grandPiano', [[2.3, 4.6, 0]], { lid: 0.85 }),
  onStage('pianoStool', [[2.3, 6.1, 0]]),
  onStage('paddedChair', [[1.3, 6.5, 0.3 + NORTH]], { cloth: 0x2f4d8a }),
  onStage('noteStand', [[3.7, 8, EAST - 0.4 + NORTH], [3.3, 9.7, WEST + 0.35]], { sheet: true }), // prettier-ignore
  onStage('noteStand', [[2.2, 8.4, WEST]], { bars: 8, color: 0x1c1c1d }),
  onStage('noteStand', [[1.7, 10.4, WEST + 0.5]], { board: 0x6d452a }),
  onStage('paddedChair', [[2.9, 7.9, EAST - 0.4], [2.5, 9.5, EAST + 0.35], [1.4, 8.4, EAST], [1, 10.2, EAST + 0.5]], { cloth: 0x2f4d8a }), // prettier-ignore
  onStage('standingFlag', [[0.7, 1.4, EAST]], FLAG),
  onStage('celloCase', [[0.05, 3, EAST]]),
  onStage('violinCase', [[0.9, 7.4, 0.4]]),
  onStage('table', [[2.9, 0.3, 0]], { wide: 2.4, deep: 0.8 }),
  { thing: 'tableCloth', wide: 2.4, deep: 0.8, drop: 0.7, cloth: 0x1d2747, y: STAGE + 0.76, places: [[2.9, 0.3, 0]] },
  { thing: 'papers', y: STAGE + 0.78, places: [[2.5, 0.3, 0.2]] },
  { thing: 'paddedChair', cloth: 0x38435c, places: SEATS },
  { thing: 'radiator', wide: 1.8, y: 0.12, places: [[8.6, -0.38, 0], [11.4, -0.38, 0]] }, // prettier-ignore
  { thing: 'exitSign', y: 2.45, places: [[20.3, 13.58, NORTH]] },
  { thing: 'extinguisher', places: [[18.9, 13.58, NORTH]] },
  { thing: 'coatRail', y: 1, places: [[17.4, 13.58, NORTH]] },
  { thing: 'wallClock', y: 2.75, places: [[13, 13.58, NORTH]] },
];

// Where one waits before a concert and leaves one's coat.
const WAITING = [
  { thing: 'noticeBoard', wide: 2.4, y: 0.95, texts: ['KONSER\nTAKVİMİ', 'Piyano resitali\nCuma 20.00', 'Oda müziği\nSalı 19.30', 'Koro seçmeleri'], places: [[8.2, 13.62, 0]] }, // prettier-ignore
  { thing: 'framedPicture', wide: 0.7, high: 1, y: 1.65, places: [[11.2, 13.62, 0], [12.6, 13.62, 0], [14, 13.62, 0], [15.4, 13.62, 0]] }, // prettier-ignore
  { thing: 'receptionDesk', color: 0x8a5c38, places: [[13.6, 22.9, NORTH]] },
  { thing: 'monitor', y: 0.74, places: [[13.2, 23, 0]] },
  { thing: 'papers', y: 0.74, places: [[14, 22.9, 0.3]] },
  { thing: 'swivelChair', places: [[13.6, 23.7, NORTH]] },
  { thing: 'sofa', cloth: 0x7c2f33, places: [[8.2, 20.4, 0], [10.2, 20.4, 0]] }, // prettier-ignore
  { thing: 'table', wide: 0.9, deep: 0.6, high: 0.42, places: [[9.2, 21.6, 0]] },
  { thing: 'pottedPlant', wide: 0.55, places: [[5.7, 21.8, 0], [18.6, 23.7, 0]] }, // prettier-ignore
  { thing: 'rubberPlant', places: [[5.6, 14.4, 0]] },
  { thing: 'clothesRail', places: [[7.1, 16.9, 0.1], [9.1, 17, -0.05]] }, // prettier-ignore
  { thing: 'umbrellaStand', places: [[19.8, 23.6, 0]] },
  { thing: 'doormat', wide: 1.8, places: [[19.7, 22.2, EAST]] },
];

// A room of a pupil's own: two walls to play against, a mirror to see the bow in.
const PRACTICE = [
  { thing: 'uprightPiano', against: 'left', along: 0.4, wood: 0x4a2a1a },
  { thing: 'wallMirror', against: 'back', along: 0.35, up: 0.3, wide: 1.6 },
  { thing: 'guitarCase', against: 'back', along: 0.8 },
  { thing: 'celloCase', against: 'back', along: 0.94 },
  { thing: 'bandKeyboard', against: 'right', along: 0.3, off: 0.1 },
  { thing: 'paddedPanel', against: 'right', along: 0.75, up: 1.1 },
  { thing: 'radiator', against: 'back', along: 0.62, up: 0.12 },
  { thing: 'wallClock', against: 'left', along: 0.85, up: 2.2 },
];

/** A café with its side rooms over a small hall for concerts, with a room to practise in and one to change in. */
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
          {
            cut: 'x',
            at: [8.9, 16.3],
            parts: [
              {
                name: 'store',
                use: [
                  { thing: 'steelShelves', against: 'left', along: 0.3 },
                  { thing: 'steelShelves', against: 'left', along: 0.7 },
                  { thing: 'foldingChair', against: 'back', along: 0.2 },
                  { thing: 'crate', against: 'back', along: 0.5 },
                  { thing: 'crate', against: 'back', along: 0.62 },
                  { thing: 'trolley', against: 'right', along: 0.3 },
                  { thing: 'bandKeyboard', against: 'right', along: 0.6 },
                ],
                things: [
                  { thing: 'celloCase', places: [[3.2, -1, NORTH]] },
                  { thing: 'noteStand', sheet: false, places: [[4.4, -4, 0.4], [4.9, -3.6, 1.2], [4.3, -3.2, 2]] }, // prettier-ignore
                ],
                doors: [{ to: 'hall', at: [6.7, -0.4], wide: 1.5, leaves: 2 }],
              },
              {
                name: 'practice',
                use: PRACTICE,
                things: [
                  { thing: 'noteStand', places: [[12.4, -3.6, 0.3], [13.6, -3.2, -0.4]] }, // prettier-ignore
                  { thing: 'shellChair', places: [[12.5, -2.8, NORTH + 0.3], [13.9, -2.4, NORTH - 0.4]] }, // prettier-ignore
                  { thing: 'violinCase', places: [[11.4, -2.4, 0.9]] },
                ],
                doors: [{ to: 'hall', at: [15.2, -0.4], wide: 1 }],
              },
              {
                name: 'dressing',
                use: [
                  { thing: 'wallMirror', against: 'left', along: 0.45, up: 0.85, needed: true, told: { wide: 2, high: 1.1 } },
                  { thing: 'clothesRail', against: 'back', along: 0.2 },
                  { thing: 'lockers', against: 'back', along: 0.6 },
                  { thing: 'sofa', against: 'right', along: 0.5, told: { cloth: 0x4b5a52 } },
                  { thing: 'coatRail', against: 'right', along: 0.15, up: 1 },
                  { thing: 'pottedPlant', against: 'back', along: 0.97 },
                ],
                things: [
                  { thing: 'table', wide: 2.2, deep: 0.5, places: [[16.68, -3.8, EAST]] },
                  { thing: 'shellChair', places: [[17.5, -4.3, WEST], [17.6, -3.3, WEST + 0.3]] }, // prettier-ignore
                  { thing: 'waterBottle', y: 0.76, places: [[16.6, -4.4, 0]] },
                  { thing: 'papers', y: 0.76, places: [[16.7, -3.4, EAST]] },
                  { thing: 'violinCase', places: [[21, -1.5, 0.3]] },
                ],
                doors: [{ to: 'hall', at: [20.1, -0.4], wide: 1 }],
              },
            ],
          },
          {
            ...{ name: 'hall', ...HALL, things: CONCERT, dressing: null },
            raised: { area: [-1.5, -0.4, STAGE_END, 11.9], high: STAGE, steps: [{ at: [STAGE_END, 1.4], wide: 1.4 }, { at: [STAGE_END, 10.8], wide: 1.4 }], wall: null, wood: 0xb9824c, side: 0x6f3b2a }, // prettier-ignore
            doors: [{ to: 'passage', at: [20.3, 13.6], wide: 1.6, leaves: 2 }],
          },
          { name: 'passage', things: WAITING, doors: [{ at: [20.9, 22.2], wide: 1.8, leaves: 2, name: 'east' }] },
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
              { name: 'washroom', use: 'washroom', doors: ['entry'] },
              {
                name: 'entry',
                sides: { cafe: 'glass' },
                things: [
                  { thing: 'doormat', wide: 1.8, places: [[0.8, 0, EAST]] },
                  { thing: 'pottedPlant', wide: 0.5, places: [[0.4, 5.6, 0]] },
                  { thing: 'umbrellaStand', places: [[0.3, 2.4, 0]] },
                  { thing: 'noticeBoard', wide: 1.8, y: 0.95, texts: ['BU AKŞAM\n20.00', 'Piyano resitali', 'Salon alt kattadır'], places: [[2.6, 6.55, NORTH]] }, // prettier-ignore
                  { thing: 'framedPicture', wide: 0.7, high: 0.9, y: 1.6, places: [[1.6, -2.85, 0]] },
                  { thing: 'sofa', cloth: 0x4b4f55, places: [[2.6, 5.9, NORTH]] },
                ],
                doors: [
                  { at: [0, 0], wide: 1.8, high: 2.4, leaves: 2, look: { color: 0x2a2624, panes: true }, name: 'main' },
                  { to: 'cafe', wide: 1.8, high: 2.4, leaves: 2, look: { panes: true } },
                ],
              },
              { name: 'office', use: 'office', doors: [{ to: 'entry', at: [4.65, 6.6] }] },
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
                things: [
                  // the counter towards the tables, its workers behind it
                  { thing: 'cakeCounter', wide: 1.8, places: [[10.4, 14.5, NORTH]] },
                  { thing: 'coldCounter', wide: 1.8, places: [[12.3, 14.5, NORTH]] },
                  { thing: 'coffeeCounter', wide: 1.7, places: [[14.15, 14.5, NORTH]] },
                  { thing: 'shopCounter', wide: 1.4, places: [[15.8, 14.5, NORTH]] },
                  { thing: 'trayPile', y: 0.95, places: [[15.35, 14.5, NORTH]] },
                  // along the wall behind it
                  {
                    thing: 'steelTable',
                    wide: 2.2,
                    places: [
                      [12.2, 18.35, NORTH],
                      [14.6, 18.35, NORTH],
                    ],
                  },
                  { thing: 'teaUrn', y: 0.9, places: [[14.2, 18.4, NORTH]] },
                  {
                    thing: 'waterBottle',
                    y: 0.9,
                    places: [
                      [11.5, 18.4, 0],
                      [11.62, 18.32, 0],
                      [13, 18.42, 0],
                    ],
                  },
                  { thing: 'glassRefrigerator', places: [[9.6, 18.35, NORTH]] },
                  { thing: 'menuBoard', y: 1.95, places: [[12.6, 18.77, NORTH]] },
                  { thing: 'wallClock', y: 2.3, places: [[15.6, 18.77, NORTH]] },
                  { thing: 'wheeledBin', places: [[17.2, 18.3, NORTH]] },
                  { thing: 'sortingBins', places: [[7.4, 14.4, NORTH]] },
                  { thing: 'pottedPlant', places: [[20.6, 14.6, 0]] },
                ],
              },
              {
                name: 'pantry',
                use: [
                  { thing: 'refrigerator', against: 'back', along: 0.3 },
                  { thing: 'wireShelves', against: 'back', along: 0.7 },
                  { thing: 'crate', against: 'right', along: 0.3 },
                  { thing: 'crate', against: 'right', along: 0.45 },
                  { thing: 'trayTrolley', against: 'right', along: 0.75 },
                  { thing: 'wheeledBin', against: 'left', along: 0.92 },
                ],
                things: [
                  {
                    thing: 'canShelves',
                    places: [
                      [9.6, 19.15, 0],
                      [11, 19.15, 0],
                    ],
                  },
                  { thing: 'apronHooks', y: 1.5, places: [[13.2, 18.86, 0]] },
                  { thing: 'mopBucket', places: [[8.3, 19.2, 0]] },
                ],
                doors: [{ to: 'galley', at: [7, 18.8] }],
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
  { name: 'hall', eye: [19, -1.9, 7], look: [2, -2.7, 6.2] },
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
  'the storey under it, open to the east: a small hall furnished by the pictures of the concert hall by the school of music, a practice room, a dressing room',
];
