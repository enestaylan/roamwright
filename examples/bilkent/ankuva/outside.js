/**
 * The court south of Ankuva. A strip of sky behind the arch, then the doors. To either
 * hand a sheltered walk and restaurant terraces before it. The planters leave lanes
 * through to the doors. Spacing between the photographed bays is inferred.
 * @module
 */
import { tableWithChairs } from 'roamwright/geometry/rooms/cafe-tables.js';
import { gardenSteps } from './park.js';
import { LETTERING } from '../data/ankuva.js';
import { EAST, LOWER, SOUTH, UPPER, WEST } from './shape.js';

const PAVING = -0.025,
  CREAM = 0xe0d7ca,
  PORT = 0x311011,
  GREEN = 0x285346,
  IRON = 0x282b30,
  WOOD = 0x885b3b,
  GAP = 9.6,
  PIER = 0.84,
  SIDE = (GAP + PIER) / 2,
  BEAM = 64,
  EDGE = 64.95,
  TOP = LOWER + UPPER,
  FRONT = 68.5,
  POOL = 75;
const piers = [0.4, 9, 20.9, WEST - SIDE, WEST + SIDE, 48, 57.4, 67, 76, 85.6, EAST - SIDE, EAST + SIDE, 113, 123, 129.8];
const eaves = {
  // The deep return ends at each jamb. Only the beam crosses the opening.
  outline: [
    [-0.4, SOUTH],
    [EAST - GAP / 2, SOUTH],
    [EAST - GAP / 2, 63.45],
    [EAST + GAP / 2, 63.45],
    [EAST + GAP / 2, SOUTH],
    [130.5, SOUTH],
    [130.5, EDGE],
    [-0.4, EDGE],
  ],
  y: PAVING,
  under: 7.85 - PAVING,
  thick: TOP - 7.85,
  surface: 'render',
  colour: CREAM,
  ceiling: { surface: 'paint', colour: PORT },
  piers: { places: piers.map(x => [x, BEAM]), size: [PIER, PIER], surface: 'render', colour: CREAM },
  fascia: { near: [EAST, EDGE], surface: 'slabPanels', slab: [1.5, 2.1], colour: 0xf2ebdf, wear: 0.16 },
  lamps: { places: piers.slice(1).map((x, i) => [(piers[i] + x) / 2, BEAM]), size: 0.24 },
};
const lettering = (text, x, y, z, high, color, more) => ({
  ...LETTERING,
  text,
  high,
  color,
  places: [[x, z]],
  y,
  ...more,
});
const front = [
  {
    thing: 'archSign',
    wide: GAP,
    deep: 0.38,
    bar: 0.06,
    steel: GREEN,
    text: 'ANKUVA',
    y: 3.1,
    places: [[EAST, BEAM - 0.19]],
    name: { color: 0xe2e2de, rim: 0.15, rimColor: 0x394843, stroke: 0.21, out: 0.09 },
    badge: { sides: 3, hole: 0.56, color: 0x214f42 },
  },
  {
    thing: 'wallRelief',
    blocks: 0,
    rays: 0,
    boss: 0.09,
    wide: 1.47,
    thick: 0.16,
    color: 0xe6a14e,
    ground: 0xd34c2c,
    y: 8.22,
    places: [[EAST - 4.43, EDGE + 0.04]],
  },
  lettering('Rollhouse', EAST + 0.82, 8.34, EDGE + 0.04, 1.16, 0xdcdfe5, { fit: 8.45, out: 0.18, rim: 0.24, rimColor: 0x24232e }),
  {
    thing: 'wallLantern',
    color: GREEN,
    bracket: { braced: false, reach: 0.45 },
    y: 3.3,
    places: [WEST - SIDE, WEST + SIDE, EAST - SIDE, EAST + SIDE].map(x => [x, BEAM + PIER / 2]),
  },
  {
    thing: 'coolingBox',
    y: 5.54,
    way: 'left',
    pipe: 0.8,
    places: [
      [45.1, SOUTH],
      [78, SOUTH],
      [109.5, SOUTH],
      [111, SOUTH],
    ],
  },
  {
    thing: 'roofUnit',
    y: TOP + 0.01,
    places: [
      [15, 18],
      [64, 20],
      [108, 15],
      [28, 51],
      [71, 54],
      [112, 52],
    ],
  },
  {
    thing: 'doormat',
    wide: 5.4,
    deep: 1.65,
    y: PAVING,
    places: [
      [WEST, SOUTH + 1],
      [EAST, SOUTH + 1],
    ],
  },
];

// The square steel frames are outside the pier line. The timber screen of the
// restaurant is fixed to its own frame, clear of the upper strip of windows.
const frames = [
  [1.3, 10.1],
  [21.6, 28],
  [40.4, 53.5],
  [58.5, 65.8],
  [77.4, 85.4],
  [107.2, 114.6],
  [121.4, 129.6],
];
const terraces = frames.map(([left, right]) => {
  const colour = left > EAST ? WOOD : IRON;
  return {
    outline: [
      [left, 64.6],
      [right, 64.6],
      [right, FRONT],
      [left, FRONT],
    ],
    y: PAVING,
    under: 3.25 - PAVING,
    thick: 0.24,
    surface: 'metal',
    colour,
    ceiling: { surface: 'wood', colour: 0x514033 },
    piers: {
      size: [0.16, 0.16],
      places: [left + 0.16, right - 0.16].flatMap(x => [
        [x, 64.8],
        [x, FRONT - 0.2],
      ]),
    },
    lamps: {
      places: [
        [left + 1.7, 66.5],
        [right - 1.7, 66.5],
      ],
      size: 0.17,
    },
  };
});
const names = [
  {
    thing: 'slatPanel',
    board: false,
    lying: true,
    broad: 0.1,
    gap: 0.17,
    deep: 0.085,
    wide: 8.2,
    high: 1.2,
    y: 3.49,
    wood: WOOD,
    places: [[125.5, FRONT - 0.13]],
  },
  lettering('Mezzaluna', 125.5, 3.78, FRONT - 0.015, 0.61, 0x30282a, { of: 'iron', fit: 7.5 }),
  lettering('Lokal 71', 46.9, 4.12, SOUTH, 0.58, 0xe44335, { fit: 7.4 }),
  lettering('Borrdo', 61.7, 4.12, SOUTH, 0.58, 0x643139, { fit: 6 }),
];
// Paired tables share one shade. Its pole goes between them, never through a tabletop.
const shaded = [
  [12.5, 66.2],
  [17.7, 66.3],
  [55.7, 66.6],
  [69, 66.4],
  [74, 66.2],
  [88.2, 66.2],
  [92.6, 66.4],
];
const places = [
  ...[[3,66.5],[5.8,66.3],[8.5,66.6],[23.3,66.5],[26.2,66.4],[42.2,66.6],[45,66.3],[48.6,66.5],[51.5,66.4]], // prettier-ignore
  ...[[60.4,66.5],[64,66.5],[79,66.6],[81.5,66.4],[83.8,66.6],[109.1,66.6],[112.7,66.5],[123.1,66.5],[125.6,66.6],[128.1,66.4]], // prettier-ignore
  ...shaded.flatMap(([x, z]) => [
    [x - 1, z],
    [x + 1, z],
  ]),
];
/** The seats and tables read by the evening crowd as well as by the terrace. */
export const tables = places.map(([x, z], i) =>
  tableWithChairs([x, z], {
    wide: 0.78,
    deep: 0.74,
    chairs: 2,
    turn: 0.11 * Math.sin(x),
    table: { thing: 'slatTable', color: x > EAST ? WOOD : 0x514137, y: PAVING },
    chair: { thing: 'chair', wood: i % 3 ? 0x372b26 : 0x5d4940, y: PAVING },
    bears: i % 4 === 1 ? [{ thing: 'teaGlass', y: 0.74 + PAVING }] : [],
  }),
);
const parasol = { y: PAVING, height: 2.45, reach: 1.76, hem: 0.14, rise: 0.55, pole: 'metal', sides: 8 };
const claret = { ...parasol, colours: [0x772234, 0x702034] };
const planters = [
  3.3, 6.2, 9.1, 12, 17.9, 21, 24, 26.9, 42, 45, 48, 51, 54, 60.4, 63.4, 69, 72, 75, 79, 82, 85, 88, 91, 94, 109, 112, 123.4, 126.3, 129.2,
].map((x, i) => {
  const timber = x < WEST || x > EAST;
  return {
    thing: 'windowBox',
    y: PAVING,
    places: [[x, FRONT + 0.43]],
    box: { wide: 2.72, high: timber ? 0.62 : 0.53, deep: 0.66, wall: 0.045, of: timber ? 'wood' : 'iron', color: timber ? WOOD : IRON },
    plant: {
      wide: 2.58,
      high: timber ? 0.32 : 0.68,
      deep: 0.54,
      leaf: i % 3 ? 0x455e29 : 0x536833,
      long: 0.085,
      shaggy: 0.16,
      seed: i + 37,
    },
  };
});
// Each pool has its own stone lip and a fine painted steel guard on the lip.
const basins = [49, 55.6, 62.2];
const rail = { thing: 'slatScreen', metal: GREEN, high: 0.84, deep: 0.022, broad: 0.022, gap: 0.105, y: PAVING + 0.19 };
const water = [
  {
    thing: 'brimBasin',
    wide: 6.35,
    deep: 2.8,
    rim: 0.21,
    high: 0.19,
    low: 0.08,
    color: 0xb5b2ab,
    water: 0x344645,
    y: PAVING,
    places: basins.map(x => [x, POOL]),
  },
  {
    ...rail,
    wide: 6.2,
    places: basins.flatMap(x => [
      [x, POOL + 1.27],
      [x, POOL - 1.27, Math.PI],
    ]),
  },
  {
    ...rail,
    wide: 2.5,
    places: basins.flatMap(x => [
      [x - 3.04, POOL, -Math.PI / 2],
      [x + 3.04, POOL, Math.PI / 2],
    ]),
  },
];
const walk = { surface: 'flags', seed: 60, colour: 0x9e9b96 };
const bands = [
  [SOUTH, 69.9, walk],
  [69.9, 70.7, { surface: 'setts', seed: 3, colour: 0xa19c91 }],
  [70.7, 77, walk],
];

/** The outside read by the house and the ground. */
export const around = {
  flights: gardenSteps.flights,
  porches: [eaves, ...terraces],
  things: [...front, ...names, ...tables.flat(), ...planters, ...water],
  parasols: [
    { ...claret, places: shaded.slice(0, 2) },
    { ...claret, open: 0.08, places: shaded.slice(2, 3) },
    { ...parasol, colours: [0xddd4bc, 0xd1c8b4], places: shaded.slice(3) },
  ],
  aprons: [
    ...gardenSteps.aprons,
    ...bands.map(([from, to, stone]) => ({
      ...stone,
      outline: [
        [-0.6, from],
        [130.7, from],
        [130.7, to],
        [-0.6, to],
      ],
      y: PAVING,
      wear: 0.49,
      edge: false,
      blend: 7,
    })),
  ],
};
