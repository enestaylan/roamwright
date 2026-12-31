/**
 * The open cafés below the gallery in inside/42 and 121. Deep red booths facing one
 * another over small tables, a second row of tables past a dark half wall. The positions
 * of the kitchens and the furniture beyond the first tables are inferred.
 * @module
 */
import { cafeTables, tableWithChairs } from 'roamwright/geometry/rooms/cafe-tables.js';
import { entrances } from './shape.js';

const OAK = 0x986e4e,
  PORT = 0x642c29,
  DARK = 0x392b26,
  RED = 0x990e02,
  WHITE = 0xeee9dc,
  RIGHT = Math.PI / 2,
  lamps = { every: 3.6, size: 0.24, colour: 0xffcb8c, power: 0.54 },
  dining = {
    floor: { surface: 'wood', colour: 0x987457 },
    wall: { surface: 'paint', colour: 0x59443a },
    ceiling: { colour: 0x3d3330 },
    lamps,
  };

/** The low back of the kiosk carries its red fascia. The short end is open for the agent. */
export const kiosk = [
  { thing: 'shopCounter', wide: 3.24, high: 1.03, color: 0xb29e77, top: WHITE, of: 'wood', places: [[68.07, 37.8, Math.PI]] },
  {
    thing: 'piercedWall',
    wide: 3.6,
    high: 2.36,
    thick: 0.13,
    across: 1,
    head: 'flat',
    tiers: [{ foot: 0.99, high: 1.07, wide: 3.23 }],
    color: RED,
    places: [[68.25, 39.74]],
  },
  {
    thing: 'shopSign',
    wide: 2.3,
    high: 0.5,
    lines: [{ text: 'Jolly', high: 0.36, capitals: false }],
    ink: RED,
    color: WHITE,
    y: 2.06,
    places: [[68.25, 39.675, Math.PI]],
  },
  { thing: 'piercedWall', wide: 2.2, high: 1.04, thick: 0.14, tiers: [], color: RED, places: [[70.14, 38.705, RIGHT]] },
  { thing: 'piercedWall', wide: 0.36, high: 1.03, thick: 0.69, tiers: [], color: RED, places: [[69.89, 37.8]] },
  { thing: 'swivelChair', places: [[67.67, 38.97, Math.PI - 0.16]] },
];

const booths = [
  {
    thing: 'paddedBench',
    wide: 5.8,
    deep: 0.68,
    back: 1.03,
    cloth: PORT,
    color: DARK,
    places: [
      [62, 45.34, RIGHT],
      [63.64, 45.34, -RIGHT],
      [72.27, 45.34, RIGHT],
      [73.91, 45.34, -RIGHT],
    ],
  },
  {
    thing: 'footTable',
    round: false,
    wide: 0.84,
    top: OAK,
    places: [62.82, 73.09].flatMap(x => [43.2, 44.62, 46.07, 47.5].map(z => [x, z])),
  },
  {
    thing: 'teaGlass',
    y: 0.74,
    places: [
      [62.64, 43],
      [73.24, 46.18],
      [72.88, 45.97],
    ],
  },
  {
    thing: 'napkinBox',
    y: 0.74,
    places: [
      [62.83, 44.92],
      [73.1, 43.48],
    ],
  },
];

/** The cafés on either side of the travel office, opening straight on the lower walk. */
export const bistros = [
  {
    ...dining,
    front: null,
    name: 'lokal',
    wide: 12,
    use: 'cafe',
    room: {
      things: [
        {
          thing: 'piercedWall',
          wide: 3.8,
          high: 0.94,
          thick: 0.21,
          tiers: [],
          ribs: 0.085,
          color: 0x393436,
          places: [
            [41.38, 42.18],
            [49, 42.18],
          ],
        },
        ...cafeTables({
          places: [
            [41.2, 44],
            [49.4, 44.3],
            [48.8, 47.2],
          ],
          each: 3,
          chair: 'paddedChair',
          off: 0.24,
          bears: [['cup', 1]],
          seed: 44,
        }),
      ],
    },
  },
  { ...dining, front: null, name: 'booths', wide: 14.4, use: 'eatingPlace', room: { things: booths } },
];

/** Tables flank a clear path down from the walking street to each terrace door. */
export const terraceRooms = [
  {
    ...dining,
    name: 'coffee',
    doors: [entrances.coffee],
    sides: { hall: 'open' },
    things: [
      ...cafeTables({
        places: [
          [3.2, 43.5],
          [6.2, 43.9],
          [10, 44.5],
          [4.6, 46.8],
          [8.4, 47.7],
          [4.3, 54.2],
          [9, 53.7],
          [6.8, 57.4],
          [11.2, 57.8],
          [18.7, 44.6],
          [22.4, 44.8],
          [26.2, 44.4],
          [20.2, 47.6],
          [25.5, 47.7],
          [18.4, 51.1],
          [21.4, 51.4],
          [18.8, 54.5],
          [22.5, 54.4],
          [26, 54.6],
          [21, 58.2],
          [25.1, 58.1],
        ],
        paints: [DARK, OAK],
        each: 4,
        bears: [
          ['teaGlass', 0.66],
          ['napkinBox', 0.45],
        ],
        seed: 15,
      }),
      { thing: 'shopCounter', color: DARK, places: [[4.2, 50.7, RIGHT]] },
      { thing: 'cakeCounter', wide: 2.6, places: [[6.02, 49.5]] },
      { thing: 'coffeeCounter', wide: 2.3, places: [[6.02, 51.83, Math.PI]] },
      { thing: 'drinksCabinet', places: [[1.25, 50.8, RIGHT]] },
      // two panels: the wall between the windows bears no third
      { thing: 'menuBoard', panels: 2, each: 0.95, y: 1.87, lit: true, places: [[-0.48, 50.65, RIGHT]] },
      {
        thing: 'pottedPlant',
        places: [
          [1.2, 43.2],
          [27, 58.8],
          [26, 51.2],
        ],
      },
    ],
  },
  {
    ...dining,
    name: 'restaurant',
    doors: [entrances.restaurant],
    sides: { hall: 'open' },
    floor: { surface: 'tile', colour: 0xbbab8d },
    things: [
      ...[
        [108, 44],
        [111.4, 44.2],
        [114.5, 44.8],
        [108.3, 47.2],
        [112.8, 47.9],
        [108, 55.4],
        [112, 54.6],
        [108.7, 58.3],
        [112.7, 58],
        [121.8, 44.2],
        [125.8, 44],
        [123, 47.4],
        [127.4, 47.3],
        [121.4, 50.8],
        [125.1, 51.2],
        [122.3, 54.5],
        [127.5, 54.4],
        [122.6, 58.1],
        [127, 58],
      ].flatMap((place, i) =>
        tableWithChairs(place, {
          wide: 1.26,
          deep: 0.84,
          chairs: 3 + (i % 2),
          turn: 0.09 * Math.sin(i),
          table: { thing: 'table', wood: OAK, high: 0.76 },
          chair: { thing: 'paddedChair' },
          bears: [{ thing: i % 3 ? 'napkinBox' : 'dish', y: 0.76 }],
        }),
      ),
      { thing: 'shopCounter', places: [[110.65, 51.4, RIGHT]] },
      { thing: 'coffeeCounter', places: [[108.96, 50.52, Math.PI]] },
      { thing: 'coldCounter', places: [[108.96, 52.26]] },
      { thing: 'drinksCabinet', places: [[106.45, 51.6, RIGHT]] },
      {
        thing: 'pottedPlant',
        places: [
          [128.9, 43.1],
          [129, 51.1],
          [114.9, 59.2],
        ],
      },
    ],
  },
];
