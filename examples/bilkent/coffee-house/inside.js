/**
 * The coffee house within: its hall round the ring of columns, the counter under its green bulkhead, the store and the toilets, and every seat, as the
 * photographs of 2016 to 2026 show them.
 * @module
 */
import { softCorners } from 'roamwright/math/plane/soft-corners.js';
import {
  ceilingAt,
  COLUMNS,
  WING_SOUTH,
  WING_EAST,
  WING_NORTH,
  NORTH,
  NORTH_EAST,
  NORTH_WEST,
  RING,
  round,
  SOUTH,
  SOUTH_EAST,
  SOFFIT,
  SOUTH_WEST,
  TONES,
  WEST,
  wallOf,
} from './shape.js';

const { oak, cream, white, charcoal, sage, slate, black, boards, veneer, golden, carpet, floorboards } = TONES,
  // along the walls: the counter's two, the south ones, the wing's
  wallNW = wallOf(NORTH_WEST, WEST), // from the shelves to the bend of the counter
  wallW = wallOf(WEST, SOUTH_WEST), // from the bend to the dark wall
  wallN = wallOf(NORTH, NORTH_WEST),
  wallSE = wallOf(SOUTH, SOUTH_EAST),
  /** The store's corners. */
  STORE_WEST = wallW.at(2.4, 0),
  STORE_EAST = wallW.at(2.4, 3.2),
  STORE_SOUTH = [-0.61, 7.08],
  /** The toilets'. */
  [TOILETS_WEST, TOILETS_EAST, TOILETS_INNER_EAST, TOILETS_INNER_WEST] = [
    wallSE.at(1.3, 0),
    wallSE.at(6.35, 0),
    wallSE.at(6.35, 1.95),
    wallSE.at(1.3, 1.95),
  ],
  dark = wallOf(STORE_WEST, STORE_EAST), // the wall with the store's door, from the outer wall inwards
  long = wallOf(STORE_EAST, STORE_SOUTH), // the cream wall south of it
  toilets = wallOf(TOILETS_INNER_WEST, TOILETS_INNER_EAST),
  WALL = 0.35,
  NORTH_WEST_LONG = Math.hypot(WEST[0] - NORTH_WEST[0], WEST[1] - NORTH_WEST[1]);

const LIFTED = 0.02; // metres a thing hangs off what it is on
const on = ({ at, yaw }, u, out, turn = 0) => [...at(u, out), yaw + turn];
const CHAIR = { thing: 'chair', filled: 'rails', count: 3, wood: 0x7b4c2c, tall: 0.46 },
  TABLE = { thing: 'footTable', top: 0xb98c5a, metal: 0x1d1e20, thick: 0.032 };

// A round table with its chairs, and what is on it.
const table = ([x, z], { wide = 0.8, chairs = 3, turn = 0, cups = 1 } = {}) => [
  { ...TABLE, wide, places: [[x, z]] },
  {
    ...CHAIR,
    places: Array.from({ length: chairs }, (_, i) => {
      const angle = turn + (i * 2 * Math.PI) / chairs,
        far = wide / 2 + 0.2 + 0.05 * Math.sin(i * 7 + x);
      return [x + Math.sin(angle) * far, z + Math.cos(angle) * far, angle + Math.PI + 0.14 * Math.sin(i * 5 + z)];
    }),
  },
  ...(cups ? [{ thing: 'paperCup', y: 0.74, places: [[x + 0.16, z - 0.12]] }] : []),
];
const sofa = (seats, places, more = {}) => ({ thing: 'sofa', seats, tufted: 2, cloth: 0xb48f5c, wood: 0x3c2417, places, ...more }),
  PURPLE = { seats: 1, each: 0.66, arms: 0, back: 0.5, cloth: 0x3f2a35, marks: [0xc9a35a, 0xb9b2ae, 0x8a5a78], tufted: 0 },
  OLIVE = { seats: 1, each: 0.68, arms: 0, back: 0.46, cloth: 0x2f4a33, wood: 0xa9814f, tufted: 0 };

// What can be read on the boards in the photographs, without the prices of that year.
const FILTER = [
    'FILTER COFFEE & TEA',
    ['Chai Tea Latte'],
    ['Tea'],
    ['Fresh Filter Coffee'],
    ['Vanilla Filter Coffee'],
    ['Türk Kahvesi'],
    'COLD BREW',
  ],
  MENUS = [
    [
      'FRAPPUCCINO',
      ['Java Chip'],
      ['Caramel'],
      ['Coffee'],
      ['Mocha'],
      ['Espresso'],
      ['Caramel Cream'],
      ['Chocolate Cream'],
      ['Vanilla Cream'],
    ],
    [...FILTER, 'HOT CHOCOLATE & MOCHA', ['Signature Hot Chocolate'], ['Kids Hot Chocolate'], ['Caffè Mocha'], ['White Chocolate Mocha']],
    ['ESPRESSO BEVERAGES', ['Caffè Latte'], ['Cappuccino'], ['Caffè Americano'], ['Caramel Macchiato'], ['Flat White'], ['Espresso']],
  ];
const MENU = { thing: 'menuBoard', lit: true, face: 0xb8431c, ink: 0xfbeee0, head: 0xffe9b8, frame: black, high: 0.66, y: 2.02 };

// The counter: along the north-west wall and round the bend of the house to the dark wall.
const FRONT = 1.95, // metres from the outer face of the wall to the middle of the counter
  BACK = WALL + 0.31,
  CASE_AT = 2.2, // where along the north-west wall the pastry case begins
  counter = [
    {
      thing: 'chilledCase',
      wide: 1.5,
      deep: 0.8,
      high: 1.36,
      base: 0.52,
      tiers: 3,
      color: golden,
      places: [on(wallNW, CASE_AT + 0.75, FRONT + 0.05)],
    },
    {
      thing: 'barCounter',
      wide: 1.25,
      deep: 0.65,
      color: golden,
      top: 0x4a4744,
      of: 'polished',
      places: [on(wallNW, CASE_AT + 2.17, FRONT)],
    },
    {
      thing: 'barCounter',
      wide: 0.45,
      deep: 0.65,
      color: golden,
      top: 0x9b6438,
      tongue: 0.4,
      side: -1,
      places: [on(wallW, 1.1, FRONT)],
    },
    // the back bar with its machines, dark stone on steel cupboards
    {
      thing: 'barCounter',
      wide: 2.9,
      deep: 0.6,
      high: 0.9,
      color: 0x3a3b3c,
      top: 0x2f2b28,
      of: 'stone',
      places: [on(wallNW, CASE_AT + 1.75, BACK)],
    },
    { thing: 'barCounter', wide: 1.9, deep: 0.6, high: 0.9, color: 0x8a5230, top: 0x2f2b28, of: 'stone', places: [on(wallW, 1.32, BACK)] },
    { thing: 'espressoMachine', y: 0.9, places: [on(wallW, 1.15, BACK)] },
    { thing: 'filterBrewer', y: 0.9, places: [on(wallNW, CASE_AT + 1.05, BACK - 0.03)] },
    { thing: 'orangePress', y: 0.9, places: [on(wallNW, CASE_AT + 1.55, BACK - 0.03)] },
    { thing: 'snackOven', y: 0.9, places: [on(wallNW, CASE_AT + 2.08, BACK)] },
    { thing: 'cupStacks', stacks: 5, lids: 2, y: 1, places: [on(wallNW, CASE_AT + 2.1, FRONT - 0.16)] },
    { thing: 'cupStacks', stacks: 4, lids: 1, y: 0.92, places: [on(wallNW, CASE_AT + 0.95, BACK - 0.1), on(wallW, 1.9, BACK - 0.08)] },
    { thing: 'mosaicPanel', wide: 3.25, high: 1.02, y: 0.94, places: [on(wallNW, CASE_AT + 1.87, WALL)] },
    { thing: 'mosaicPanel', wide: 1.95, high: 1.02, y: 0.94, seed: 5, places: [on(wallW, 1.2, WALL)] },
    { ...MENU, panels: 3, each: 0.78, pictures: 0, says: MENUS, places: [on(wallNW, CASE_AT + 1.35, WALL + LIFTED)] },
    { ...MENU, panels: 2, each: 0.56, pictures: 1, places: [on(wallW, 1.1, WALL + LIFTED)] },
    { thing: 'spotRail', wide: 2.8, every: 0.7, y: 2.72, places: [on(wallNW, CASE_AT + 1.6, 1.42, Math.PI)] },
    { thing: 'spotRail', wide: 1.5, every: 0.7, y: 2.72, places: [on(wallW, 1.3, 1.42, Math.PI)] },
    { thing: 'hangingGlobe', wide: 0.17, y: 1.95, places: [on(wallW, 1.95, 2.1), on(wallW, 2.06, 1.95)] },
    { thing: 'wetFloorSign', text: null, warns: true, places: [on(wallNW, 0.55, 1.6, 0.5)] },
    {
      thing: 'standingCard',
      y: 1.36,
      places: [on(wallNW, CASE_AT + 0.4, FRONT - 0.2), on(wallNW, CASE_AT + 0.75, FRONT - 0.2), on(wallNW, CASE_AT + 1.1, FRONT - 0.2)],
    },
  ];

// What is sold to take home: two bays of oak shelves on cupboards at the counter's end, a rack of coffee and its baskets beside a column.
// Mugs and cups with the dark one sees into, tumblers of steel with their lids, presses of glass, and boxes between them.
const MUG = { form: 'mug', wide: [0.085, 0.095], high: [0.1, 0.12], deep: 0.095, gap: 0.022, stuff: 'polished', lid: 0x2a2522, run: 4 },
  FLASK = { form: 'tumbler', wide: 0.075, high: [0.18, 0.21], deep: 0.075, gap: 0.016, stuff: 'polished', run: 5 },
  GIFTS = [
    ...[0xf3efe6, 0xf3efe6, 0xc8452c, 0x23262a, 0xe9e2d2].map(color => ({ ...MUG, color })),
    ...[0x2f6d6a, 0x9aa0a3, 0x5a3f63, 0x1f5a45, 0xc23a5e].map(color => ({ ...FLASK, color, lid: 0x26292b })),
    { form: 'jar', wide: 0.1, high: [0.17, 0.2], deep: 0.1, gap: 0.03, stuff: 'polished', color: 0x8f9a9c, lid: 0x1d1f20, run: 3 },
    'boxes',
  ],
  shelves = [
    { thing: 'displayShelves', wide: 1.7, high: 2.25, deep: 0.34, shelves: 5, cupboards: 0.74, bays: 0.85, goods: GIFTS, metal: 0xb06a38, edge: 0x9a5a30, doors: 0xd9b973, says: ['Her Zaman Yanınızda', 'Evinizde Sizinle'], sign: 0x4a4f4c, ink: 0xf2eee2, colors: [0xf1ede4, 0xf1ede4, 0x9c2f26, 0x1f5a45, 0x23262a, 0xc6532c, 0xb9bcbc], places: [on(wallN, 5.0, WALL + 0.02)] }, // prettier-ignore
  ];

const inRing = [
  {
    thing: 'hoodedStove',
    stone: 0x94836c,
    trim: 0x9a9284,
    wide: 1.1,
    high: 1.25,
    hood: 0.8,
    neck: 0.5,
    rise: 0.4,
    flue: 3.6,
    places: [[0, 0, -Math.PI / 8]],
  },
  sofa(2, [[0.75, 1.95, Math.PI + 0.1], [1.95, -0.55, -Math.PI / 2 + 0.12]]), // prettier-ignore
  sofa(1, [[-1.15, 1.75, 2.75], [-1.95, -0.35, 1.45]], { each: 0.64 }), // prettier-ignore
  { thing: 'sofa', ...PURPLE, places: [[-0.75, -1.95, 0.35]] },
  { thing: 'rimmedTable', wide: 0.72, places: [[-0.35, 1.22], [1.2, -1.25], [-1.42, 0.72], [1.18, 0.98]] }, // prettier-ignore
  { thing: 'paperCup', y: 0.55, places: [[-0.3, 1.1], [1.3, -1.2], [-1.5, 0.8]] }, // prettier-ignore
  { thing: 'laptop', y: 0.55, places: [[1.16, 1.02, 0.4]] },
];

const seats = [
  // at the two tall windows
  { thing: 'sofa', ...OLIVE, places: [[...wallN.at(1.35, 1.25), wallN.yaw + 2.5], [...wallN.at(2.75, 1.2), wallN.yaw - 2.3]] }, // prettier-ignore
  { thing: 'rimmedTable', wide: 0.6, places: [wallN.at(2.02, 0.95)] },
  ...table(wallN.at(3.35, 1.35), { chairs: 2, turn: 0.6, wide: 0.7 }),
  // along the glass towards the veranda, on the dark carpet
  ...table([4.5, -3.6], { chairs: 3, turn: 0.4 }),
  ...table([5.9, -2.6], { chairs: 3, turn: 1.6 }),
  ...table([3.45, -5.05], { chairs: 2, turn: 0.9, wide: 0.7 }),
  // the wing
  { thing: 'sofa', ...OLIVE, cloth: 0x3f4a2c, places: [[8.95, 0, -1.06], [7.3, 0.2, 1.28]] }, // prettier-ignore
  { thing: 'rimmedTable', wide: 0.66, places: [[8.15, 0.45]] },
  sofa(2, [[9.75, 3.55, -2.75]], { cloth: 0x2b2624, tufted: 0 }),
  sofa(1, [[10.75, 1.75, -1.7]], { cloth: 0x2b2624, tufted: 0 }),
  { thing: 'rimmedTable', wide: 0.7, places: [[9.55, 2.25]] },
  ...table([7.7, 2.6], { chairs: 3, turn: 0.2 }),
  // the south side: small tables along the cream walls, and the long one with letters round its rim
  ...table(long.at(3.8, 0.85), { chairs: 2, turn: 0.5, wide: 0.7 }),
  ...table(long.at(5.5, 0.85), { chairs: 2, turn: 0.45, wide: 0.7 }),
  ...table([5.2, 1.3], { chairs: 2, turn: 0.9, wide: 0.7 }),
  // the cabinet with milk, sugar and spoons
  { thing: 'barCounter', wide: 1.1, deep: 0.5, high: 0.95, color: oak, top: 0x7a4b2b, places: [[...round(292, 2.85), 2.36 + Math.PI]] },
  { thing: 'basket', wide: 0.5, high: 0.34, places: [[...round(330, 3.4), 0], [...round(341, 3.35), 1]] }, // prettier-ignore
  { thing: 'displayShelves', wide: 0.62, high: 1.35, deep: 0.26, shelves: 4, sides: 2, goods: { form: 'pack', wide: [0.085, 0.1], high: [0.19, 0.24], deep: 0.07, gap: 0.012, stuff: 'cloth', run: 5 }, colors: [0x4a2520, 0x6b2f22, 0x2f3d33, 0x7d5a2a], metal: 0x2b2a29, places: [[...round(336, 2.9), 0.42]] }, // prettier-ignore
];

const PICTURE = { thing: 'framedPicture', broad: 0, wide: 0.75, high: 0.75 };
const onWalls = [
  { thing: 'wallSconce', color: black, y: 2.05, places: [on(long, 1.3, 0.08), on(long, 3.3, 0.08), on(toilets, 0.8, 0.08), on(toilets, 4.1, 0.08), on(wallN, 0.35, WALL), on(wallN, 3.95, WALL)] }, // prettier-ignore
  { ...PICTURE, y: 1.75, places: [on(long, 2.6, 0.08), on(long, 4.4, 0.08)] },
  {
    ...PICTURE,
    wide: 1,
    high: 0.7,
    y: 1.8,
    seed: 9,
    places: [on(wallOf(SOUTH_EAST, WING_SOUTH), 1.4, WALL), on(wallOf(SOUTH_EAST, WING_SOUTH), 2.7, WALL)],
  },
  { ...PICTURE, wide: 0.5, high: 0.4, y: 1.55, seed: 4, places: [on(wallOf(SOUTH_EAST, WING_SOUTH), 2.05, WALL)] },
  { thing: 'airUnit', y: 2.45, places: [on(long, 0.9, 0.08)] },
  { thing: 'radiator', wide: 1.1, y: 0.12, places: [on(wallN, 2.0, WALL), on(long, 3.1, 0.08)] },
  { thing: 'exitSign', y: 3.05, places: [on(wallOf(NORTH_EAST, NORTH), 4.65, WALL)] },
  { thing: 'extinguisher', places: [on(toilets, 3.2, 0.08)] },
  {
    thing: 'wallSheet',
    wide: 0.3,
    high: 0.42,
    y: 1.5,
    text: 'FİYATLARIMIZA\nKDV DAHİLDİR',
    paper: 0xf3efe2,
    places: [on(wallN, 5.0, WALL + 0.36), on(dark, 1.4, 0.08)],
  },
];

const spot = (compass, far) => {
  const [x, z] = round(compass, far);
  return [x, z, ceilingAt(x, z) - 0.035];
};
const lit = [
  // two spots in each field of boards, and those in the soffit
  ...[12, 33, 57, 78, 303, 327, 348].flatMap(compass => [spot(compass, 4.5), spot(compass, 6)]),
  ...[168, 192].map(compass => spot(compass, 4.5)),
  spot(213, 3.6),
  ...[96, 104].flatMap(compass => [spot(compass, 7.2), spot(compass, 9.4)]),
  ...[22, 112, 202, 292].map(compass => spot(compass, 2.25)),
].map(([x, z, y]) => ({ thing: 'downlight', y, places: [[x, z]] }));
const air = [22.5, 157.5, 247.5].map(compass => {
  const [x, z] = round(compass, 3.65);
  return {
    thing: 'ceilingCassette',
    wide: 1.15,
    pitch: -0.27,
    y: ceilingAt(x, z) - 0.004,
    places: [[x, z, Math.PI - (compass * Math.PI) / 180]],
  };
});

const BEAM = { wide: 0.45, deep: 0.32, colour: white, lift: 0.03 },
  inward = (compass, far) => ({ ...BEAM, line: [round(compass, RING + 0.1), round(compass, far)] }),
  // a field of white plaster in a sector, from the ring to where its boards begin
  field = compass => [round(compass + 20, 2.7), round(compass - 20, 2.7), round(compass - 21, 4.45), round(compass + 21, 4.45)]; // prettier-ignore

const hall = {
  name: 'hall',
  outline: [
    NORTH,
    NORTH_WEST,
    WEST,
    STORE_WEST,
    STORE_EAST,
    STORE_SOUTH,
    SOUTH,
    TOILETS_WEST,
    TOILETS_INNER_WEST,
    TOILETS_INNER_EAST,
    TOILETS_EAST,
    SOUTH_EAST,
    WING_SOUTH,
    WING_EAST,
    WING_NORTH,
    NORTH_EAST,
  ],
  floor: {
    ...{ surface: 'flags', seed: 40, colour: slate, wear: 0.3 }, // squares of 40 cm
    patches: [
      // carpet along the glass and in the wing, boards within the ring and before the two tall windows
      { outline: softCorners([[2.4, -6.6], [5.4, -5.4], [9.9, -1.4], [11.55, 1], [10.55, 4.8], [6.72, 3.1], [5.3, 0.9], [4.3, -1.7], [2.7, -4.3]], 0.6), surface: 'cloth', colour: carpet, wear: 0.35 }, // prettier-ignore
      { outline: Array.from({ length: 8 }, (_, i) => round(i * 45, RING - 0.3)), surface: 'wood', colour: floorboards, wear: 0.3 },
      { outline: [wallN.at(0.7, WALL), wallN.at(3.5, WALL), wallN.at(3.1, 1.9), wallN.at(1.2, 2.05)], surface: 'wood', colour: floorboards, wear: 0.3 }, // prettier-ignore
    ],
  },
  wall: { surface: 'paint', colour: cream, wear: 0.05, dado: { high: 1.1, surface: 'veneer', colour: veneer, wear: 0.15, line: { colour: 0xa8743a, high: 0.05 } } }, // prettier-ignore
  walls: [
    { near: dark.at(1.6, 0), surface: 'paint', colour: charcoal, dado: null },
    { near: wallNW.at(NORTH_WEST_LONG / 2, 0), surface: 'paint', colour: 0x5d5a45, dado: null },
    { near: wallW.at(1.2, 0), surface: 'paint', colour: 0x5d5a45, dado: null },
  ],
  lamps: null,
  columns: { at: COLUMNS, wide: 0.46, round: true, surface: 'paint', colour: 0xf0eee8 },
  ceiling: {
    ...{ follows: 'roof', high: SOFFIT, surface: 'paint', colour: white },
    boards: {
      ...{ wide: 0.2, gap: 0.02, colour: boards, wear: 0.12, level: false },
      // the wing's is of plaster, and a field for the air before three of the beams
      leave: [[[1, 0.4], [15, 7.3], [15, -2.3]], ...[22.5, 157.5, 247.5].map(field)], // prettier-ignore
    },
    beams: [
      { ...BEAM, line: COLUMNS.toReversed(), closed: true, wide: 0.42, deep: 0.34 },
      ...[0, 45, 81, 114, 177, 315].map(compass => inward(compass, { 0: 7.35, 45: 7.3, 81: 9.6, 114: 7, 177: 7.1, 315: 7.3 }[compass])),
      inward(270, 7.25),
      inward(222.5, 4.1),
      // the green bulkhead over the counter
      {
        line: [wallNW.at(2.35, 0.98), wallNW.at(NORTH_WEST_LONG - 0.42, 0.98)],
        wide: 1.26,
        deep: 0.62,
        colour: sage,
        lift: 0.3,
        wear: 0.05,
      },
      { line: [wallW.at(0.4, 0.98), wallW.at(2.38, 0.98)], wide: 1.26, deep: 0.62, colour: sage, lift: 0.3, wear: 0.05 },
    ],
  },
  things: [...counter, ...shelves, ...inRing, ...seats, ...onWalls, ...lit, ...air],
  doors: [
    {
      at: wallOf(NORTH_EAST, NORTH).at(2.93, 0),
      name: 'main',
      wide: 1.9,
      high: 2.2,
      leaves: 2,
      glazed: { wide: 5, high: 3.3, across: 5, up: [2.25, 1.05], frame: black, doors: [0.8] },
    },
    { at: wallOf(WING_NORTH, NORTH_EAST).at(3, 0), name: 'veranda', wide: 0.95, high: 2.2, leaves: 1, glazed: { wide: 5, high: 3, across: 5, up: [2.25, 0.75], frame: black, doors: [0.12] } }, // prettier-ignore
    { at: wallNW.at(1.75, 0), wide: 0.9, high: 2.1, leaves: 1, barred: true, look: { color: 0xd8c7a0, peep: false } },
  ],
};

const TILED = {
    floor: { surface: 'tile', colour: 0x8b8a86 },
    wall: { surface: 'tile', colour: 0xe8e4da, wear: 0.05 },
    ceiling: { high: 2.6, colour: white },
  },
  OAK_DOOR = { color: 0xc49a63 };
const store = {
  ...{
    name: 'store',
    outline: [STORE_WEST, SOUTH_WEST, STORE_SOUTH, STORE_EAST],
    floor: { surface: 'tile', colour: 0x9a9891 },
    ceiling: { high: 2.6 },
  },
  doors: [{ to: 'hall', at: dark.at(2.62, 0), wide: 1, look: { ...OAK_DOOR, peep: [0.3, 0.3, 1.5] } }],
  things: [
    { thing: 'steelShelves', places: [on(wallW, 3.6, WALL + 0.3), on(wallW, 4.7, WALL + 0.3)] },
    { thing: 'refrigerator', places: [on(wallOf(SOUTH_WEST, SOUTH), 1.2, WALL + 0.4)] },
  ],
};
const DEEP = 1.95, // metres of the toilets, from the outer face of the wall
  half = (from, to) => [wallSE.at(from, 0), wallSE.at(to, 0), wallSE.at(to, DEEP), wallSE.at(from, DEEP)],
  // one of the two, its door at `lobby` metres along the wall, its basin on the far partition at `far`
  room = (name, far, lobby) => {
    const side = Math.sign(lobby - far);
    return {
      ...{ name, outline: half(Math.min(far, lobby), Math.max(far, lobby)), ...TILED },
      doors: [{ to: 'lobby', at: wallSE.at(lobby, 1.33), wide: 0.92, look: OAK_DOOR }],
      things: [
        { thing: 'closet', places: [on(wallSE, lobby - side * 0.55, WALL)] },
        { thing: 'washbasin', places: [[...wallSE.at(far + side * 0.08, 0.68), wallSE.yaw + (side * Math.PI) / 2]] },
      ],
    };
  };

/** Where those behind the counter stand, and which way they look: at the till, at the case, and at the machine with their back to the house. */
export const BEHIND = [
  { spots: [wallNW.at(CASE_AT + 2, 1.28), wallNW.at(CASE_AT + 1.1, 1.28)], yaw: wallNW.yaw },
  { spots: [wallW.at(1.15, 1.28)], yaw: wallW.yaw + Math.PI },
];

/** The line they wait in, from the till back along the case, `[x, z]`. */
export const QUEUE = [wallNW.at(CASE_AT + 2.1, 2.72), wallNW.at(CASE_AT - 0.3, 2.72), [-2.2, -4.35]];

/** The hall, the store and the two toilets with their lobby, as `storeys[0].rooms` of the plan takes them. */
export const rooms = [
  hall,
  store,
  room('men', 1.3, 3.05),
  {
    name: 'lobby',
    outline: half(3.05, 4.6),
    ...TILED,
    wall: { colour: cream },
    floor: hall.floor,
    doors: [{ to: 'hall', wide: 0.95, high: 2.1, kind: 'open' }],
  },
  room('women', 6.35, 4.6),
];
