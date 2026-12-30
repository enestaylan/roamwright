/**
 * Rollhouse below Ankuva. Twenty-four lanes, pale approaches, grey shell chairs and yellow-edged
 * tables as in inside/122 and the house's photographs. The room boundaries and the number and
 * order of the billiard tables are estimates.
 * @module
 */
import { bowlingSize } from 'roamwright/geometry/props/bowling-lanes.js';
import { gamesRooms } from './rollhouse.js';

const NAVY = 0x23354e,
  YELLOW = 0xe5b82d,
  CHALK = 0xeee8df,
  IRON = 0x363238,
  CHERRY = 0x753933,
  MAPLE = 0xa99a70,
  EAST = Math.PI / 2,
  LID = 3.5,
  ceiling = { high: LID, surface: 'paint', colour: 0xdaccac },
  panels = { size: [1.16, 0.56], every: 3.6, colour: 0xfff6ee, power: 0.92 },
  carpet = { surface: 'cloth', colour: 0x3b3945, wear: 0.32 };

// A line of square posts between every four lanes leaves room for both gutters.
// The chairs face the pins. A second aisle runs behind the racks to the counter.
const { wide, deep, deck } = bowlingSize(),
  back = 9.92,
  foul = back + deep,
  edge = 34.8,
  groups = [30.4, 38.24, 46.08, 53.92, 61.76, 69.6],
  centres = groups.flatMap(x => [x - wide / 2, x + wide / 2]),
  posts = [34.32, 42.16, 50, 57.84, 65.68],
  standingPins = [
    {},
    { right: [3, 6, 10] },
    {},
    { left: [7, 10] },
    {},
    {},
    { right: [1, 2, 4, 7] },
    {},
    { left: [5] },
    {},
    { right: [6, 10] },
    {},
  ],
  scores = [
    [48, 62],
    [27, 34],
    [0, 0],
    [81, 93],
    [0, 0],
    [0, 0],
    [61, 78],
    [0, 0],
    [132, 109],
    [0, 0],
    [114, 102],
    [0, 0],
  ];

const bowling = {
  name: 'bowling',
  floor: carpet,
  wall: { surface: 'paint', colour: 0xe9be45, skirting: { high: 0.15, surface: 'wood', colour: 0x63402c } },
  lamps: panels,
  ceiling: {
    ...ceiling,
    beams: [
      {
        line: [
          [26.1, 29],
          [73.9, 29],
        ],
        wide: 0.36,
        deep: 0.65,
        colour: CHALK,
      },
    ],
  },
  columns: {
    wide: 0.68,
    colour: CHALK,
    surface: 'paint',
    at: posts.flatMap(x => [
      [x, 15.4],
      [x, 23.6],
      [x, 38.3],
    ]),
  },
  raised: {
    along: 'z',
    area: [centres[0] - wide / 2, foul, centres.at(-1) + wide / 2, edge],
    high: deck,
    wall: null,
    wood: MAPLE,
    side: 0x9f7147,
  },
  doors: [{ to: 'games', kind: 'open', at: [74, 40], wide: 3, high: 2.8 }],
  things: [
    ...centres.flatMap((x, i) => {
      const first = 2 * i + 1,
        [home, away] = scores[i];
      return [
        {
          thing: 'bowlingPair',
          places: [[x, back + deep / 2]],
          first,
          maple: MAPLE,
          gutter: 0xa1a6ae,
          text: 'Rollhouse',
          seed: 128 + i,
          high: LID,
          ...standingPins[i],
        },
        { thing: 'ballReturn', places: [[x, edge - 1.25]], y: deck, count: [6, 5, 7, 4, 8][i % 5], seed: i + 5 },
        {
          thing: 'pointsBoard',
          places: [[x - 0.65, 29.18]],
          wide: 1.22,
          high: 0.69,
          deep: 0.055,
          y: 2.69,
          home,
          away,
          names: [String(first), String(first + 1)],
          left: null,
          lamps: CHALK,
          color: NAVY,
        },
        {
          thing: 'wallScreen',
          places: [[x + 0.65, 29.18]],
          wide: 1.22,
          high: 0.69,
          y: 3.035,
          screen: { shows: home ? 'chart' : 'picture' },
          seed: i + 21,
        },
      ];
    }),
    { thing: 'barCounter', wide: 0.64, deep: 0.47, high: 0.72, color: 0xb6b1a9, top: 0xc5c0b6, places: centres.map(x => [x, 35.23]) },
    {
      thing: 'monitor',
      wide: 0.44,
      high: 0.28,
      y: 0.72,
      screen: { shows: 'chart', tilt: 0.38, rise: 0.055 },
      places: centres.map(x => [x, 35.23]),
    },
    { thing: 'rimmedTable', wide: 1.08, high: 0.76, inlay: NAVY, color: YELLOW, band: YELLOW, places: centres.map(x => [x, 36.74]) },
    {
      thing: 'shellChair',
      shell: 0xccc9c4,
      places: centres.flatMap((x, i) => [
        [x - 0.92, 36.26, Math.PI - 0.49],
        [x + 0.92, 36.28, -Math.PI + 0.53],
        [x - 0.4, 37.55, Math.PI - 0.1 * (i % 4)],
        [x + 0.4, 37.57, Math.PI + 0.18],
      ]),
    },
    { thing: 'bowlingRack', across: 3, down: 3, full: 0.86, metal: IRON, places: groups.map(x => [x, 38.6]) },
  ],
};

const games = [
    'snookerTable',
    'caromTable',
    'caromTable',
    'poolTable',
    'poolTable',
    'snookerTable',
    'poolTable',
    'caromTable',
    'poolTable',
    'snookerTable',
  ],
  tables = games.map((thing, i) => ({ thing, x: 29.3 + 4.6 * i })),
  red = {
    surface: 'paint',
    colour: 0x964e40,
    dado: { high: 1.12, surface: 'wood', colour: CHERRY, line: { high: 0.075, colour: 0x523124 } },
  };
const billiards = {
  name: 'billiards',
  doors: [{ to: 'bowling', at: [71.8, 42], kind: 'open', wide: 2.6, high: 2.55 }],
  ceiling: { ...ceiling, colour: 0xc7ab83 },
  floor: { surface: 'cloth', colour: 0x72372a, wear: 0.26 },
  wall: red,
  lamps: null,
  things: [
    ...tables.map(({ thing, x }, i) => ({
      thing,
      places: [[x, 47.65, EAST]],
      seed: 103 + i,
      ...(i === 4
        ? {
            shots: [
              [-0.84, 0.35, 0],
              [0.3, 0.48, 8],
              [0.67, -0.36, 5],
              [-0.04, 0.25, 13],
              [0.9, 0.1, 11],
            ],
          }
        : {}),
      ...(i === 2 || i === 7 ? { cue: null } : {}),
    })),
    {
      thing: 'shadeLamp',
      shape: 'cone',
      drop: 1.53,
      wide: 0.42,
      high: 0.22,
      diffuser: true,
      color: 0xf2d18c,
      cord: 0x59432d,
      y: LID,
      places: tables.flatMap(({ thing, x }) =>
        (thing === 'snookerTable' ? [-1.14, -0.38, 0.38, 1.14] : [-0.79, 0, 0.79]).map(dz => [x, 47.65 + dz]),
      ),
    },
    { thing: 'sofa', cloth: 0x3d2d26, tufted: 3, seats: 2, places: tables.map(({ x }) => [x, 52.39, Math.PI]) },
    { thing: 'rimmedTable', high: 0.54, wide: 0.74, places: tables.slice(1).map(({ x }) => [x - 2.3, 52.35]) },
    { thing: 'framedPicture', wide: 1.25, high: 0.87, y: 1.32, places: tables.map(({ x }) => [x, 52.94, Math.PI]) },
  ],
};

const lobby = {
  name: 'rollhouse',
  sides: { games: 'open' },
  wall: red,
  floor: carpet,
  ceiling,
  lamps: panels,
  things: [
    {
      thing: 'shoeRack',
      down: 8,
      across: 8,
      full: 0.83,
      wood: 0x563128,
      places: [
        [80.09, 20, EAST],
        [80.09, 22.2, EAST],
        [80.09, 24.4, EAST],
      ],
    },
    { thing: 'shopCounter', wide: 2.1, panel: NAVY, top: YELLOW, places: [[82.35, 20.8, EAST]] },
    { thing: 'barCounter', wide: 3.2, high: 0.95, color: NAVY, top: YELLOW, places: [[82.35, 23.53, EAST]] },
    {
      thing: 'shopSign',
      wide: 4.4,
      high: 0.62,
      color: IRON,
      ink: CHALK,
      lines: [{ text: 'Rollhouse', high: 0.4 }],
      y: 2.45,
      places: [[80.08, 22.1, EAST]],
    },
    {
      thing: 'paddedBench',
      wide: 2.45,
      places: [
        [97.4, 20, -EAST],
        [97.4, 24, -EAST],
      ],
    },
  ],
};

/** The public part of the basement follows the two halls and the way down to them. */
export const cellar = {
  height: 4,
  outline: [
    [26, 9.5],
    [26, 53],
    [74, 53],
    [74, 42],
    [98, 42],
    [98, 9.5],
    [80, 9.5],
    [80, 26],
    [74, 26],
    [74, 9.5],
  ],
  rooms: {
    cut: 'x',
    at: [74],
    parts: [
      { cut: 'z', at: [42], parts: [bowling, billiards] },
      { cut: 'z', at: [26], parts: [lobby, gamesRooms] },
    ],
  },
};
