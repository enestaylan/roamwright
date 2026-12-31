/**
 * The ground landing of Library A. The red stone forks at the turnstiles, then turns out under the plan stands.
 * The line of sight between the outer door and the reference section stays clear.
 * @module
 */
const EAST = Math.PI / 2,
  WEST = -EAST,
  WALNUT = 0x65412d,
  IVORY = 0xece8de,
  OAK = 0xb28250,
  BLACK = 0x262426,
  STEEL = 0xa6a3a0,
  RED = 0x962635,
  TRAVERTINE = { surface: 'travertinePanels', colour: 0xac956c, wear: 0.15, dado: null };

const bands = [
  [
    [-3.4, -0.5],
    [-6.35, 0.42],
    [-9, 0.42],
    [-9, -1.3],
  ],
  [
    [-3.4, 4.7],
    [-6.35, 3.78],
    [-9, 3.78],
    [-9, 5.5],
  ],
  [
    [-6.35, 0.42],
    [-6.35, 3.78],
  ],
  [
    [-8, 0.42],
    [-8, 3.78],
  ],
  [
    [-9, 0.42],
    [-9, 3.78],
  ],
  ...[-1, 1].flatMap(sign =>
    [0, 1.65].map(offset => [
      [-6.35 - offset, 2.1 + sign * 1.68],
      [-6.6 - offset, 2.1 + sign * 2.9],
      [-7.1 - offset, 2.1 + sign * 4.1],
      [-7.84 - offset, 2.1 + sign * 5.2],
      [-8.78 - offset, 2.1 + sign * 6.13],
    ]),
  ),
];

const columns = {
  at: [
    [-8.6, -0.8],
    [-8.6, 5.1],
  ],
  round: true,
  wide: 1.05,
  surface: 'stone',
  colour: 0xb0872c,
};
const plans = columns.at.map(([x, z]) => [x + 0.94, z, EAST]);
const gates = [
  { thing: 'armGate', closed: 'none', shown: 0x308bea, places: [-0.84, 0.22, 1.36, 2.84].map(z => [-5.1, z, EAST]) },
  { thing: 'armGate', closed: 'none', wide: 0.45, long: 0.7, high: 1.25, color: 0x902049, lid: 0x69203f, places: [[-5.1, 3.38, EAST]] },
  { thing: 'officeDesk', drawers: null, color: BLACK, wide: 1.92, places: [[-5.1, 4.82, WEST]] },
  { thing: 'monitor', y: 0.74, places: [[-4.98, 4.43, WEST]] },
  { thing: 'keyboard', y: 0.74, places: [[-5.29, 4.43, WEST]] },
  { thing: 'deskPhone', y: 0.74, places: [[-5.28, 5.52, WEST]] },
  {
    thing: 'swivelChair',
    places: [
      [-5.88, 4.46, EAST],
      [-5.97, 5.35, EAST],
    ],
  },
  {
    thing: 'plantedWall',
    wide: 1.93,
    high: 0.76,
    of: 'wood',
    color: OAK,
    cap: OAK,
    plants: { leaf: 0x355336 },
    places: [
      [-4.85, -2.68, WEST],
      [-4.85, 7.14, WEST],
    ],
  },
  { thing: 'bookcase', wide: 1.04, high: 1.7, wood: OAK, places: [[-4.75, 9.15, WEST]] },
  { thing: 'noteStand', wide: 0.62, high: 0.88, tall: 0.38, leans: 0.86, sheet: true, board: STEEL, color: STEEL, places: plans },
  {
    thing: 'roomSign',
    plate: { wide: 0.43, high: 0.19, from: 1.27, off: 0.05, band: 0.46, color: 0x187abb, second: 0x187abb },
    name: { text: 'Library', high: 0.052, fit: 0.38, color: IVORY },
    under: { text: 'Plan', high: 0.046, color: IVORY },
    places: columns.at.map(([x, z]) => [x + columns.wide / 2 - 0.045, z, EAST]),
  },
  {
    thing: 'noticeBoard',
    wide: 1.15,
    high: 1.2,
    y: 1.1,
    places: [
      [-20.38, 0.18, EAST],
      [-20.38, 3.62, EAST],
    ],
  },
];

const cases = [-2.49, 6.52].map(z => [-8.6, z, EAST]);
const exhibits = [
  { thing: 'table', wide: 1.46, deep: 0.64, high: 0.69, wood: OAK, legs: { leg: 0.047, rails: 'none' }, places: cases },
  {
    thing: 'glassCase',
    wide: 1.46,
    deep: 0.64,
    y: 0.69,
    block: { high: 0.045, foot: 0, of: 'wood', color: OAK },
    glass: { high: 0.19, metal: WALNUT, edge: 0.025 },
    places: cases,
  },
  {
    thing: 'openBook',
    y: 0.735,
    places: [
      [-8.6, -2.8, EAST],
      [-8.6, 6.73, EAST],
    ],
  },
  {
    thing: 'papers',
    y: 0.735,
    places: [
      [-8.6, -2.05, EAST],
      [-8.6, 6.18, EAST],
    ],
  },
];

const front = {
  thing: 'lowWall',
  high: 1.09,
  deep: 0.28,
  of: 'wood',
  color: WALNUT,
  capOf: 'stone',
  cap: IVORY,
  foot: STEEL,
  over: 0.01,
  coping: 0.065,
};
const loans = [
  {
    ...front,
    wide: 1.64,
    places: [
      [-12.97, 7.5],
      [-9.65, 7.5],
    ],
  },
  { ...front, wide: 1.62, high: 0.86, color: IVORY, places: [[-11.31, 7.5]] },
  { ...front, wide: 2.28, places: [[-8.64, 8.5, EAST]] },
  {
    thing: 'officeDesk',
    wide: 1.58,
    deep: 0.68,
    color: WALNUT,
    places: [
      [-12.97, 8.02],
      [-9.65, 8.02],
    ],
  },
  {
    thing: 'monitor',
    y: 0.74,
    places: [
      [-13.1, 7.91],
      [-9.78, 7.91],
    ],
  },
  {
    thing: 'keyboard',
    y: 0.74,
    places: [
      [-13.1, 8.19],
      [-9.78, 8.19],
    ],
  },
  {
    thing: 'swivelChair',
    places: [
      [-13.1, 8.72, Math.PI],
      [-9.78, 8.72, Math.PI],
    ],
  },
  { thing: 'bookCart', places: [[-15.53, 8.8, EAST]] },
  { thing: 'glassCabinet', wide: 1.4, high: 1.75, color: WALNUT, places: [[-15.22, 10.43, Math.PI]] },
  { thing: 'wallClock', y: 2.35, places: [[-14.6, 10.67, Math.PI]] },
  { thing: 'framedPicture', wide: 0.55, high: 0.68, y: 1.45, places: [-16.45, -17.72, -19].map(x => [x, 10.67, Math.PI]) },
];

/** The floor, stonework and furnishings seen from the main door. */
export const entrance = {
  columns,
  wall: TRAVERTINE,
  lamps: { bounce: 1.7, every: 2.8, size: 0.2, colour: 0xfff0d4, rim: { out: 0.025, deep: 0.018, colour: 0xd4c7b1 } },
  floor: {
    surface: 'granite',
    colour: 0xeee1cd,
    wear: 0.12,
    inlays: [
      { wide: 0.46, colour: 0x302e2b },
      { wide: 0.31, colour: 0xa3724c },
    ].flatMap(stone => bands.map(line => ({ ...stone, line }))),
  },
  things: [...gates, ...exhibits, ...loans],
};

/** The two standing catalogue stations in the side hall beyond the lift. */
export const catalogue = [
  { thing: 'officeDesk', wide: 2.45, drawers: null, high: 1.02, deep: 0.62, color: OAK, places: [[-12.83, -9.04, EAST]] },
  {
    thing: 'monitor',
    y: 1.02,
    places: [
      [-12.96, -8.49, EAST],
      [-12.96, -9.57, EAST],
    ],
  },
  {
    thing: 'keyboard',
    y: 1.02,
    places: [
      [-12.7, -8.49, EAST],
      [-12.7, -9.57, EAST],
    ],
  },
  { thing: 'shelves', wood: BLACK, wide: 0.92, high: 1.36, places: [[-12.98, -10.81, EAST]] },
  { thing: 'officeDesk', wide: 1.76, deep: 0.42, drawers: null, high: 1.04, color: OAK, places: [[-10.36, -8.18, WEST]] },
  { thing: 'deskPhone', y: 1.04, places: [[-10.39, -8.48, WEST]] },
  { thing: 'wireDuct', wide: 1.65, from: 1.24, places: [[-10.12, -8.18, WEST]] },
];

const endDesks = [
  [-17.97, -25.19],
  [-15.31, -25.19],
];
/** The accessible study room beside the north corridor. The tour shows its three adjacent computers and open floor. */
export const accessible = {
  name: 'accessible',
  floor: { surface: 'paint', colour: 0xb6d5dc, wear: 0.11 },
  wall: { surface: 'paint', colour: 0x8a9eb8, dado: null },
  lamps: { bounce: 1.7, every: 2.4, size: [0.2, 1.27], colour: 0xe3f1ff },
  doors: [{ to: 'northPassage', wide: 1.1 }],
  things: [
    { thing: 'computerPlace', wide: 1.3, top: { of: 'wood', color: 0xc5aa82 }, places: [...endDesks, [-16.64, -25.19]] },
    {
      thing: 'shelves',
      wide: 1.29,
      deep: 0.24,
      high: 0.72,
      wood: 0xbf9d69,
      shelves: [0.48],
      y: 0.74,
      places: endDesks.map(([x]) => [x, -25.42]),
    },
    { thing: 'swivelChair', shell: { shell: RED, pad: RED }, places: endDesks.map(([x]) => [x, -24.48, Math.PI]) },
    { thing: 'shellChair', shell: { shell: BLACK, pad: BLACK }, places: [[-16.64, -24.5, Math.PI]] },
    { thing: 'widePrinter', wide: 0.73, high: 0.91, sheet: 0.19, places: [[-19.05, -25.18]] },
    {
      thing: 'wallShelves',
      wood: 0x56883e,
      wide: 1.28,
      deep: 0.32,
      high: 0.44,
      bays: 3,
      shelves: 2,
      y: 1.26,
      places: [[-13.57, -24.35, WEST]],
    },
    { thing: 'wireDuct', wide: 5.3, from: 0.26, places: [[-20.39, -22.45, EAST]] },
  ],
};
