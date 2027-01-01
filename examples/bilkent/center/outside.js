/**
 * What stands before Bilkent Center, in the plan's own metres: the gable of coloured squares under its glass roof, the mesh with stars over the restaurants, the letters on the roof, the paved court with its leaning
 * lamps, benches and long planters, and the sunken court in the west from which the travelators go up. Read off the photographs.
 *
 * @module
 */
import { tableWithChairs } from 'roamwright/geometry/rooms/cafe-tables.js';
import { placesAlong } from 'roamwright/math/plane/along-line.js';
import { loadingDoors } from './service.js';
import { CANOPY } from '../data/center.js';

const DARK = 0x24282b,
  TIMBER = 0x7a563a,
  SIDEWAYS = Math.PI / 2;

/** The colours of the panes, as the photographs have them in the shade. */
const PANES = [0xfa826f, 0xff9962, 0xe9fd68, 0x609961, 0x6c8ce6, 0x849a39];

/** Where the gable stands in the south wall, between which two x, and the wall's z there. */
export const GABLE = { from: 126, to: 142, z: 116.17 };

/** The coloured panes over its doors. */
export const TINTS = {
  colours: PANES,
  from: 2,
  unbacked: [2],
  shine: 0.16,
  outward: 0.235,
  // Around/17, bottom to top. The door frame faces into the hall, so each row starts at the street's right.
  // Around/14 gives the left edge. A steel course divides the low panels from the upper four rows.
  layout: [
    [3, 5, 5, 5, 4, 3, 3, 0, 0, 1],
    [],
    [1, 3, 3, 1, 1, 0, 4, 4, 3, 3],
    [4, 0, 0, 4, 4, 3, 2, 3, 1, 0],
    [4, 3, 0, 4, 1, 0, 2, 3, 4, 0],
    [0, 3, 2, 2, 3, 3, 2, 0, 3, 4],
  ],
};

/** Dark aluminium automatic leaves at the three entrances. */
export const SLIDING = { wide: 2.8, high: 2.4, kind: 'sliding', leaves: 2, look: { color: DARK, handle: 'none', stile: 0.09, foot: 0.15 } };

/** How far the sunken court lies under the ground floor, metres. */
export const DEEP = 3.4;

const NAVE = (GABLE.from + GABLE.to) / 2,
  BUMP = 128.4, // the wall of the cafés, further out
  STATION = { x: 152.72, z: 138.15 }, // the restaurants' walls to the court and to the car park
  EDGE = 147; // where the paving of the court ends

const letters = (text, high, color, x, y, z, yaw = 0, more) => ({ thing: 'wallName', text, high, stroke: 0.22, out: 0.08, of: 'glow', color, y, places: [[x, z, yaw]], ...more }); // prettier-ignore
const plate = (text, color, ground, x, y, z, yaw, { wide = 4.6, high = 1.1, ink = 0.5 } = {}) => ({
  ...{ thing: 'litBox', wide, high, deep: 0.16, lit: ground, power: 0.26, y, places: [[x, z, yaw]] },
  name: { text, color, high: ink, fit: wide * 0.8 },
});
const hedge = (x, z, yaw = 0, wide = 3.6) => ({
  ...{ thing: 'windowBox', places: [[x, z, yaw]] },
  box: { wide, deep: 1, high: 0.52, wall: 0.07, of: 'stone', color: 0xcfccc4 },
  plant: { wide: wide - 0.3, deep: 0.74, high: 0.42, leaf: 0xa49b44, long: 0.08, shaggy: 0.22, seed: Math.round(x * 10 + z) },
});

/** The tables before the restaurants and the cafés, `[x, z, turn]`. */
const TERRACE = [[150, 127.4, 0.1], [150.2, 130.4, -0.1], [149.8, 133.6, 0.2], [76, 130.8, 0], [79.4, 131.2, 0.1], [83, 130.6, 0], [90, 131, -0.1], [93.6, 130.6, 0.1], [97, 131.1, 0], [158, 140.2, 0], [162, 140.6, 0.1], [166.4, 140.1, 0], [171, 140.5, -0.1], [192, 140.1, 0], [197, 140.4, 0.1], [203, 140.1, 0]]; // prettier-ignore

/** The timber benches of the court, `[x, z, yaw]`. */
export const BENCHES = [[118.4, 136.8, 0.2], [125.6, 134.2, SIDEWAYS], [143.8, 134.6, -0.3], [112.6, 141.6, 0], [92, 140.4, 0.1], [148.9, 124.4, SIDEWAYS]]; // prettier-ignore

/** The same chairs for the courtyard and the people who sit there. */
export const TABLES = TERRACE.map(at =>
  tableWithChairs(at, {
    wide: 0.8,
    deep: 0.8,
    chairs: 2,
    turn: at[2],
    table: { thing: 'slatTable', color: 0x4a3a2e },
    chair: { thing: 'chair', wood: 0x2c2622 },
  }),
);

const court = [
  // V-shaped lamps, benches between planters, bins: strewn as they stand there, no two rows
  { thing: 'forkedLamp', high: 5.2, places: [[121, 135.4, 0.3], [130.6, 141.8, 1.5], [146.8, 131.2, 0.9], [108, 143.2, 2.1], [88.5, 138.6, 0.5]] }, // prettier-ignore
  { thing: 'bench', wide: 2.3, deep: 0.52, high: 0.46, wood: TIMBER, places: BENCHES }, // prettier-ignore
  ...[[122.6, 139.8, 0.12], [140.2, 138.4, -0.2], [113, 134.2, 0, 4.4], [97, 142.4, 0.05, 4.4], [146.2, 142.6, 0.35], [81, 141.2, 0]].map(row => hedge(...row)), // prettier-ignore
  // the terraces of the restaurants behind their row of boxes, white and grey by turns
  ...[126.6, 128.9, 131.2, 133.5, 135.8].map((z, i) => ({
    ...hedge(147.6, z, SIDEWAYS, 2.1),
    box: { wide: 2.1, deep: 0.8, high: i % 2 ? 0.86 : 0.72, wall: 0.05, of: 'stone', color: i % 2 ? 0xdedcd6 : 0x4b4e50 },
  })),
  ...[75, 77.6, 80.2, 82.8, 88.4, 91, 93.6, 96.2].map((x, i) => ({
    ...hedge(x, BUMP + 4.9, 0, 2.3),
    box: { wide: 2.3, deep: 0.7, high: 0.7, wall: 0.05, of: 'stone', color: i % 3 ? 0x4b4e50 : 0xdedcd6 },
  })),
  ...TABLES.flat(),
  { thing: 'plantTub', box: { wide: 0.95, high: 0.75 }, plant: { shape: 'ball', stem: 0.62, high: 1.7, wide: 1.1, leaf: 0x546a33, shaggy: 0.13, long: 0.07 }, places: [[125, 122.8], [143.3, 120.2, 1], [151, 134.8, 2], [116.6, 131, 0.6], [77, 131, 1.4]] }, // prettier-ignore
  {
    thing: 'roundBin',
    color: 0x8f9493,
    places: [
      [126.4, 137],
      [145.4, 136.6],
      [106.4, 140.4],
      [90, 141],
    ],
  },
  { thing: 'sortingBins', places: [[123.2, 126.6, SIDEWAYS]] },
  { thing: 'doormat', wide: 7, deep: 1.6, places: [[NAVE, 117.4, 0]] },
  { thing: 'trolleyRow', count: 9, places: [[124.6, 119.4, SIDEWAYS]] },
];

const gable = [
  { thing: 'gableCanopy', wide: 16, deep: 6.4, eaves: 8.6, rise: 2.9, across: 5, along: 7, blinds: 0.2, bar: 0.095, cheeks: 4.1, gable: PANES.slice(0, 5), color: DARK, places: [[NAVE, 116.4, 0]] }, // prettier-ignore
  // The rightmost blind transom follows the sloping plan and sits half a wall thickness back.
  letters('GİRİŞ', 0.21, 0xf1f0eb, NAVE + 6.75, 2.47, 115.984, 0.00329, { fit: 1.25, out: 0.02 }),
];

// the wall of the cafés beside it: the names that hang on its short side; on the long one (around/75) a band of dark windows over the
// canopy, pale grey cladding with dark bars of staggered lengths over that, and a tall fin of pale boards at its east end
const glassBand = (x, wide) => ({ thing: 'slatPanel', broad: 0.09, gap: 1, deep: 0.06, wide, high: 2.2, y: 4.3, metal: DARK, board: 0x43484b, places: [[x, BUMP + 0.02, 0]] }); // prettier-ignore
const cafes = [
  plate('TepeHome', 0x1f5fa8, 0xf2f1ec, 122.42, 6.6, 119.6, SIDEWAYS, { wide: 5 }),
  plate('BILKENT CENTER', 0x3f8a42, 0xf3e9a8, 122.42, 6.6, 125, SIDEWAYS, { wide: 5 }),
  plate('koçtaş', 0xf4f2ea, 0xe2711d, 122.42, 5.2, 119.6, SIDEWAYS, { wide: 5 }),
  plate('SIEMENS', 0x0f8a8a, 0xf2f1ec, 122.42, 5.2, 125, SIDEWAYS, { wide: 5 }),
  letters('MICKEY’S', 0.62, 0xd9d6cc, 84, 4.36, BUMP + 0.34, 0),
  letters('BIG CHEFS STUDIO', 0.5, 0xe9c890, 110.4, 4.4, BUMP + 0.34, 0),
  ...[
    [77.9, 11.2],
    [90.5, 11.2],
    [103.1, 11.2],
    [115.4, 10.6],
  ].map(([x, wide]) => glassBand(x, wide)),
  {
    thing: 'slatPanel',
    lying: true,
    broad: 0.15,
    gap: 0.24,
    deep: 0.1,
    run: 7,
    pause: 3,
    wide: 49.8,
    high: 2.4,
    y: 6.55,
    metal: 0x585d65,
    board: 0xbcbdc1,
    seed: 75,
    places: [[96.2, BUMP + 0.02, 0]],
  },
  { thing: 'slatPanel', broad: 0.1, gap: 0.015, deep: 0.04, wide: 1.2, high: 6.2, y: 3.9, wood: 0xd1c0a9, board: 0xc2b49f, places: [[121.7, BUMP + 0.1, 0]] }, // prettier-ignore
  { thing: 'patioHeater', places: [[85.6, 131.4], [73.6, 131.8]] }, // prettier-ignore
];

const restaurants = [
  // to the court: mesh with stars over a dark wall of slats
  {
    thing: 'meshScreen',
    wide: 21.6,
    high: 4.6,
    out: 0.9,
    each: 2.7,
    stars: 12,
    mesh: 0xb8b4ab,
    color: 0x696b6c,
    places: [[STATION.x - 0.02, 127.2, -SIDEWAYS]],
    y: 4.5,
  },
  { thing: 'petalBadge', wide: 3.4, y: 6.8, places: [[STATION.x - 1.16, 133.6, -SIDEWAYS]] },
  { thing: 'slatPanel', broad: 0.07, gap: 0.06, wide: 5.6, high: 4.3, wood: 0x33302d, places: [[STATION.x - 0.02, 135.1, -SIDEWAYS]] },
  letters('BILKENT STATION', 0.5, 0xf0ece0, STATION.x - 0.12, 5.2 - 1.9, 135.1, -SIDEWAYS, { fit: 5, high: 0.42 }),
  // the red and gold front beside the gable
  {
    thing: 'glowBox',
    wide: 10,
    deep: 1.2,
    high: 0.9,
    drop: 0,
    band: 0.2,
    lit: 0xb8301c,
    power: 0.2,
    color: 0x6a1a14,
    y: 5,
    places: [[147.4, 116.8]],
  },
  letters('QUICK CHINA', 0.52, 0xe8b84a, 148.7, 5.19, 117.43, 0),
  // to the car park
  {
    thing: 'meshScreen',
    wide: 65,
    high: 3.6,
    out: 0.7,
    each: 3.2,
    stars: 9,
    mesh: 0xb8b4ab,
    color: 0x696b6c,
    places: [[185.6, STATION.z + 0.02, 0]],
    y: 5.3,
  },
  letters('midpoint', 0.55, 0xeceae2, 164, 4.42, STATION.z + 0.06),
  letters('DELİ YENGEÇ', 0.42, 0x8fd0e0, 181.4, 4.46, STATION.z + 0.06),
  letters('ŞENÇAM KÖFTECİSİ', 0.42, 0xf0c080, 194, 4.46, STATION.z + 0.06),
  letters('CAKE ME', 0.42, 0xf0b8c8, 207.4, 4.46, STATION.z + 0.06),
];

const roof = [
  { thing: 'roofSign', wide: 19, high: 2.8, legs: 1.5, first: { text: 'BİLKENT' }, second: { text: 'CENTER' }, y: 9.05, places: [[99, 124.6, 0]] }, // prettier-ignore
  {
    thing: 'petalBadge',
    wide: 3.6,
    spin: 0.9,
    colors: [0xd2462f, 0xe8b93a, 0x3f9a5c, 0x2f7fb8, 0xd9822b],
    y: 12.4,
    places: [[111.6, 124.9, 0]],
  },
  { thing: 'roofUnit', y: 9.05, places: [[40, 122, 0], [52, 60, 0], [92, 52, 0.02], [150, 104, 0], [196, 108, 0], [170, 56, 0], [24, 96, 0], [118, 52, 0], [68, 30, 0]] }, // prettier-ignore
];

// The court below: a pane of glass over the way to the travelators, the board that says so, two planters.
const lower = [
  letters('BİLKENT CENTER', 0.6, 0xe8c23a, 54.5, 4.7, 116.6, 0),
  { thing: 'glassCanopy', wide: 14, deep: 2.6, y: 0.4, places: [[54.5, 116.5, 0]] },
  ...[hedge(44, 131, SIDEWAYS), hedge(68.4, 122.6, SIDEWAYS)].map(row => ({ ...row, y: -DEEP })),
  {
    thing: 'forkedLamp',
    high: 4.6,
    y: -DEEP,
    places: [
      [45, 125, 0.4],
      [66.6, 134.6, 1.2],
    ],
  },
  {
    thing: 'bench',
    wide: 2.3,
    deep: 0.52,
    high: 0.46,
    wood: TIMBER,
    y: -DEEP,
    places: [
      [44.2, 134.6, SIDEWAYS],
      [68.8, 128, SIDEWAYS],
    ],
  },
  { thing: 'roundBin', color: 0x8f9493, y: -DEEP, places: [[45.2, 120.4]] },
];

const box = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; // prettier-ignore
const canopyOver = (x0, x1, z, deep) => {
  const front = z + deep - 0.3,
    places = placesAlong(
      [
        [x0 + 0.3, front],
        [x1 - 0.3, front],
      ],
      5,
    ).map(({ x, z }) => [x, z]);
  return {
    outline: box(x0, z, x1, z + deep),
    ...CANOPY,
    ceiling: { surface: 'wood', colour: TIMBER },
    piers: { places, size: [0.16, 0.16], surface: CANOPY.surface, colour: CANOPY.colour },
  };
};
const PARASOL = { reach: 1.7, sides: 4, height: 2.5, rise: 0.55, hem: 0.2, pole: 'metal' };

// The handles face the driving aisle. The noses stop just short of the planted island.
const returnBay = [
  { thing: 'freeCanopy', y: -0.35, wide: 4.2, deep: 4.2, inset: 0.22, color: 0x858e93, places: [[123.6, 167.25]] },
  ...[9, 11, 6, 8].map((count, i) => ({
    thing: 'trolleyRow',
    y: -0.35,
    count,
    places: [[122.3 + i * 0.87, 171.15 - (count - 1) * 0.24 - 0.92]],
  })),
];

/** The boxes of green one walks round. */
export const PLANTERS = court.filter(({ thing }) => thing === 'windowBox');

/** All of it, for the plan's `around`. */
export const around = {
  things: [...court, ...gable, ...cafes, ...restaurants, ...roof, ...lower, ...returnBay, ...loadingDoors],
  porches: [canopyOver(74, 98, BUMP + 0.02, 4.2), canopyOver(155, 175, STATION.z + 0.02, 4), canopyOver(188, 213, STATION.z + 0.02, 3.4)],
  parasols: [
    {
      ...PARASOL,
      colours: [0xb3262b, 0xece8dd],
      places: [
        [104.6, 133.2, 0.2],
        [108.8, 134.4, 0.5],
      ],
    },
    {
      ...PARASOL,
      colours: [0xb3262b, 0xece8dd],
      open: 0.08,
      sides: 8,
      places: [
        [149.8, 128.6, 0],
        [149.6, 131.6, 0.4],
      ],
    },
  ],
  aprons: [
    {surface:'setts',seed:4,y:-4.995,outline:[[-14.93,142.09],[-14.93,145.69],[-13.59,145.69],[-13.59,142.09]]}, // prettier-ignore
    {surface:'setts',seed:4,y:-0.12,outline:[[-2.59,142.27],[-2.59,145.87],[-0.9,145.87],[-0.9,142.27]]}, // prettier-ignore
    {
      outline: [[71.4, BUMP + 0.02], [122.45, BUMP + 0.02], [122.45, 116.25], [STATION.x - 0.03, 116.2], [STATION.x - 0.03, EDGE], [71.4, EDGE]], // prettier-ignore
      ...{
        y: -0.03,
        surface: 'flags',
        seed: 110,
        colour: 0xb1b0aa,
        wear: 0.53,
        edge: { width: 0.2, surface: 'granite', colour: 0x8f8b83 },
      },
    },
    {
      outline: [[STATION.x - 0.02, STATION.z + 0.03], [218.4, STATION.z + 0.03], [218.4, EDGE], [STATION.x - 0.02, EDGE]], // prettier-ignore
      ...{ y: -0.03, surface: 'flags', seed: 60, colour: 0xa9a59b, wear: 0.45 },
    },
  ],
  areaways: [
    {
      outline: [[40.9, 116.15], [40.9, 138.15], [46.45, 138.2], [46.45, 141], [71.1, 141], [71.1, 116.05], [62.02, 116.05], [62.02, 116.42], [46.98, 116.42], [46.98, 116.15]], // prettier-ignore
      ...{ y: -DEEP, top: -0.05, open: [[58, 141]], surface: 'concrete', colour: 0xb9b4a9, wear: 0.4 },
      ...{ rail: { colour: 0x4a5056 }, floor: { surface: 'flags', seed: 110, colour: 0xaeaaa1 } },
    },
  ],
  flights: [
    // From the road crossing to the west walk. Rest twice on the 4.85 m climb.
    {
      from: [-13.59, 143.89],
      to: [-2.59, 144.07],
      y0: -4.995,
      y1: -0.12,
      width: 3.6,
      steps: 28,
      landings: [
        { after: 9, long: 1.25 },
        { after: 19, long: 1.25 },
      ],
      surface: 'granite',
      colour: 0x827e73,
      cheeks: { width: 0.18, rise: 0.1 },
      rail: { at: [0, 1], colour: 0x335e48 },
    },
    {
      ...{ from: [58.8, 147.4], to: [58.8, 141], y0: -0.8, y1: -DEEP, width: 24.4, steps: 16, surface: 'granite', colour: 0xa9a59b },
      ...{
        rail: { at: [0, 0.34, 0.67, 1], high: 0.95, colour: 0x4a5056 },
        cheeks: { width: 0.3, rise: 0.2, surface: 'concrete', colour: 0xb9b4a9 },
      },
    },
  ],
};
