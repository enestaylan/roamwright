/**
 * Beside the lanes. Rollhouse's own photographs show the paired low seats, green carpet,
 * red drum lamps and banquettes. Its directory gives the lounge area. The divisions,
 * the positions and the number of settings here are estimates.
 * @module
 */

const EAST = Math.PI / 2,
  OAK = 0xac7246,
  WINE = 0x621e18,
  CREAM = 0xe2c89d,
  YELLOW = 0xecc520,
  GREY = 0x97958c,
  ceiling = { high: 3.2, surface: 'paint', colour: 0xf1e4d5 },
  loungeWall = 98 - 165 / 16,
  // two on either side of the step in the wall at 80
  stations = [75.41, 77.34, 80.65, 82.43];

const consoles = {
  name: 'consoles',
  doors: [{ to: 'games', at: [83.5, 29.5], kind: 'open', wide: 1.65, high: 2.35 }],
  floor: { surface: 'cloth', colour: 0x8ab738, wear: 0.25 },
  wall: { surface: 'paint', colour: 0xb34328, skirting: { high: 0.12, surface: 'wood', colour: 0x68271c } },
  ceiling,
  lamps: { every: 2.9, size: [0.57, 0.57], power: 0.76 },
  things: [
    {
      thing: 'wallScreen',
      wide: 1.16,
      high: 0.66,
      y: 1.05,
      screen: { shows: 'menu', bright: 1.12 },
      places: stations.flatMap(x => [
        [x, 26.075],
        [x, 32.925, Math.PI],
      ]),
    },
    ...[YELLOW, GREY].map((cloth, i) => ({
      thing: 'sofa',
      seats: 1,
      arms: 0,
      each: 0.86,
      deep: 0.93,
      high: 0.38,
      back: 0.51,
      legs: 0.06,
      tufted: 2,
      cloth,
      places: stations.flatMap(x => [
        [x + 0.44 - i * 0.88, 28.05, Math.PI],
        [x - 0.44 + i * 0.88, 30.95],
      ]),
    })),
    {
      thing: 'footTable',
      wide: 0.42,
      high: 0.38,
      foot: 0.15,
      top: YELLOW,
      round: false,
      places: [
        [76.53, 26.63],
        [81, 26.63],
        [78.75, 32.55],
      ],
    },
    {
      thing: 'waterBottle',
      y: 0.38,
      places: [
        [76.58, 26.63],
        [78.68, 32.48],
      ],
    },
  ],
};

// Leave the cross aisle through the door and both ways along the tables clear.
// Each bench has a pair of square tables with loose chairs opposite.
const west = [27.95, 30.05, 34.95, 37.05],
  east = [...west, 39.95],
  centre = [28.12, 30.16, 34.83, 37.14, 39.83],
  settings = [...west.map(z => [89.06, z]), ...centre.map(z => [92.58, z]), ...east.map(z => [95.7, z])].flatMap(([x, z]) => [
    [x, z - 0.445],
    [x, z + 0.445],
  ]);

const lounge = {
  name: 'lounge',
  doors: [{ to: 'games', at: [loungeWall, 32.5], wide: 1.96, kind: 'open', high: 2.4 }],
  floor: { surface: 'wood', colour: 0x814527, wear: 0.24 },
  wall: { surface: 'paint', colour: 0xc38773, dado: { high: 1.1, surface: 'wood', colour: WINE } },
  ceiling,
  lamps: { every: 3.6, size: 0.16, colour: 0xffd9b5, power: 0.56 },
  things: [
    {
      thing: 'paddedBench',
      wide: 1.8,
      length: 0.9,
      deep: 0.66,
      back: 1.04,
      cloth: WINE,
      places: [...west.map(z => [88.22, z, EAST]), ...east.map(z => [96.54, z, -EAST])],
    },
    { thing: 'footTable', round: false, wide: 0.86, top: OAK, thick: 0.047, places: settings },
    {
      thing: 'paddedChair',
      cloth: CREAM,
      wood: 0x57291c,
      places: settings.flatMap(([x, z], i) => [
        ...(x > 90 ? [[x - 0.73, z, -0.09 * (i % 3) + EAST + 0.06]] : []),
        ...(x < 95 ? [[x + 0.75, z, -EAST + 0.07 * (i % 4) - 0.12]] : []),
      ]),
    },
    {
      thing: 'plate',
      y: 0.74,
      color: 0xf4f1e5,
      body: { of: 'clay' },
      places: settings.flatMap(([x, z]) => [
        [x - 0.22, z],
        [x + 0.22, z],
      ]),
    },
    {
      thing: 'goblet',
      y: 0.74,
      color: 0xe2ebea,
      body: { of: 'clear' },
      places: settings.flatMap(([x, z]) => [
        [x - 0.12, z + 0.22],
        [x + 0.12, z - 0.22],
      ]),
    },
    {
      thing: 'napkinBox',
      y: 0.74,
      places: [
        [89.06, 30.8],
        [92.58, 28.88],
        [95.7, 34.25],
        [95.7, 37.78],
      ],
    },
    { thing: 'barCounter', wide: 2.72, high: 0.96, top: OAK, color: WINE, places: [[89.22, 40.14, Math.PI]] },
    { thing: 'filterBrewer', y: 0.96, places: [[88.7, 40.14]] },
    { thing: 'cupStacks', y: 0.96, places: [[89.74, 40.19]] },
    {
      thing: 'rubberPlant',
      wide: 0.36,
      plant: { wide: 0.49 },
      places: [27.51, 28.93, 30.23, 31.7, 32.88, 34.57, 36.05, 37.68, 39.16, 40.24].map(z => [97.21, z, z]),
    },
    {
      thing: 'rubberPlant',
      places: [
        [88.48, 31.53],
        [88.49, 33.5],
      ],
    },
    {
      thing: 'framedPicture',
      wide: 1.24,
      high: 0.84,
      y: 1.34,
      places: [
        [88.98, 26.08],
        [92.61, 26.08],
        [92.58, 41.92, Math.PI],
      ],
    },
    {
      thing: 'shadeLamp',
      shape: 'drum',
      wide: 0.9,
      high: 0.29,
      drop: 0.57,
      diffuser: true,
      color: 0xab2d20,
      y: ceiling.high,
      places: centre.map(z => [92.58, z]),
    },
  ],
};

const games = {
  name: 'games',
  floor: { surface: 'tile', colour: 0xb79d82, wear: 0.22 },
  wall: { surface: 'paint', colour: 0xad7856, dado: { high: 1.1, surface: 'wood', colour: WINE } },
  ceiling,
  lamps: { every: 3.1, size: [1.16, 0.56], power: 0.79 },
  things: [
    {
      thing: 'tableTennis',
      places: [
        [78.51, 34.69],
        [78.51, 37.85],
      ],
    },
    {
      thing: 'paddedBench',
      cloth: WINE,
      wide: 2.58,
      places: [
        [74.72, 35.74, EAST],
        [77.92, 41.32, Math.PI],
        [82.56, 41.32, Math.PI],
      ],
    },
    {
      thing: 'pottedPlant',
      places: [
        [80.18, 40.83],
        [86.62, 40.83],
      ],
    },
  ],
};

/** The long side of the lounge spans the full sixteen metres from reception to the far wall. */
export const gamesRooms = {
  cut: 'x',
  at: [loungeWall],
  parts: [
    {
      inset: [
        [74, 26],
        [74, 33],
        [83.5, 33],
        [83.5, 26],
      ],
      parts: [consoles, games],
    },
    lounge,
  ],
};
