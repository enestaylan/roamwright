/**
 * The high concrete box over the court and the low wing round its east and south. Dimensions in the frame of buildings/sports-hall.js.
 * @module
 */
const BLACK = 0x1f2022,
  LEFT = Math.PI / 2,
  RIGHT = -LEFT;

/** Floor of the upper entrance, the wing's flat roof and the highest edge of the box's roof, metres above the court. */
export const UP = 4.2,
  ANNEX = 8.5,
  COURT_ROOF = 12.9;

/** The box over the court from the air: how far it goes east and south. The wing lies beyond both, but for its low south-west corner. */
export const BOX = [35.6, 32.3],
  CORNER = 10.4;

const EAVE = 0.44, // metres its roof goes past the walls
  LOW = 10.9; // its height along the west wall

/**
 * How high the one slope of its roof lies.
 * @param {number} x Metres from the west wall.
 * @returns {number} Metres over the lower floor.
 */
export const roofAt = x => LOW + ((COURT_ROOF - LOW) * x) / BOX[0];

/** A single slope of pale sheet with standing seams, down to the west. */
export const roof = {
  ...{ kind: 'sloped', surface: 'metal', colour: 0xb9b8b0, wear: 0.35, thick: 0.3 },
  slopes: [
    {
      points: [
        [-EAVE, -EAVE],
        [-EAVE, BOX[1] + EAVE],
        [BOX[0] + EAVE, BOX[1] + EAVE],
        [BOX[0] + EAVE, -EAVE],
      ].map(([x, z]) => [x, roofAt(x), z]),
      ...{ surface: 'metal', colour: 0xb9b8b0, wear: 0.35, seams: 0.6 },
    },
  ],
  edge: { high: 0.3, surface: 'metal', colour: 0xc7c5bc },
  under: { surface: 'concrete', colour: 0xa9a195 },
  gutter: null,
  caps: null,
};

const LAND = 2.1, // fourteen steps from the street to either floor
  BAY = BOX[1] / 5, // from one group of west windows to the next
  WALL = { surface: 'concrete', colour: 0x9f9689, wear: 0.4 },
  PIER = { ...WALL, width: 0.64, out: 0.38 },
  ORANGE = { kind: 'eave', high: 1.28, out: 0.72, surface: 'metal', colour: 0xd47c4c },
  PLAIN = { kind: 'eave', high: 0.2, out: 0.2, surface: 'metal', colour: 0xc7c5bc },
  YELLOW = { surface: 'panel', colour: 0xdcb64e },
  GLASS = { sill: 0.1, head: 3.9, frame: BLACK, panes: [3, 2], bar: 0.065, sunk: 0.1 };

/** The concrete, blind where nothing else is said. */
export const front = { wall: WALL, windows: null, crown: PLAIN };

/** Window positions in metres from the left end, looking in. */
export const fronts = [
  // five groups of lights between four piers
  { near: [0, 16], piers: { ...PIER, at: [1, 2, 3, 4].map(i => i * BAY) } },
  {
    near: [0, 16],
    storeys: [1],
    windows: {
      at: [0.5, 1.5, 2.5, 3.5, 4.5].map(i => i * BAY),
      width: 5.6,
      sill: 1.65,
      head: 3.78,
      panes: [6, 2],
      frame: BLACK,
      bar: 0.08,
    },
  },
  // the low corner has one long strip of lights
  { near: [0, 38], storeys: [0], windows: { at: [36.9], width: 6.4, sill: 2.95, head: 3.55, panes: [5, 1], frame: BLACK } },
  { near: [BOX[0], 16], piers: { ...PIER, width: 0.5, at: [7.6, 15.9, 24.2] } },
  // ribs up the south wall of the box, over the wing
  { near: [18, BOX[1]], piers: { ...PIER, width: 0.5, at: [CORNER, 17.6, 30.4] } },
  { near: [37, 0], crown: ORANGE },
  // the wing to the south: small lights in the grey foot, glass between yellow posts above, orange along the edge
  {
    near: [30, 41.3],
    storeys: [0],
    windows: { at: [5.2, 14, 20.8, 27.6, 37], width: 2.2, sill: 2.75, head: 3.45, panes: [3, 1], frame: BLACK },
  },
  { near: [30, 41.3], storeys: [1], crown: ORANGE, wall: YELLOW, windows: { ...GLASS, every: 34.2 / 7, width: 4.42 } },
  { near: [CORNER, 37], crown: ORANGE },
  { near: [CORNER, 37], storeys: [1], windows: { at: [4.5], width: 7.2, sill: 2.7, head: 3.5, panes: [6, 1], frame: BLACK } },
  { near: [44.6, 20], crown: ORANGE, wall: { surface: 'concrete', colour: 0x817d78, wear: 0.46 } },
  { near: [44.6, 20], storeys: [0], windows: { at: [16.9, 19.6, 22.3], width: 1.8, sill: 2.55, head: 3.25, frame: BLACK } },
  {
    near: [44.6, 20],
    storeys: [1],
    wall: YELLOW,
    windows: { ...GLASS, at: [{ at: [2.5, 6.55], width: 3.85 }, 18.65, 23.35, { at: 37.8, width: 5.9, panes: [4, 2] }], width: 4.52 },
  },
];

// The two straight stairs to the doors of the upper floor, each parted by a rail, and the landings of concrete they arrive on.
const STAIRS = [11.4, 29.4], // metres along the east wall
  SEAT_LEVEL = 2.04,
  LAWN = 2.11,
  LEAVES = { leaf: [0x788948, 0x637736, 0x91a258, 0x697438], full: 0.48, mottled: 0.22 },
  CONCRETE = { surface: 'concrete', colour: 0xa39d92 },
  FLIGHT = {
    ...{ y0: LAND, y1: UP, width: 3.4, steps: 14, surface: 'granite', colour: 0x654440 },
    ...{ rail: { at: [0, 0.5, 1], high: 0.95, colour: BLACK }, cheeks: { width: 0.25, rise: 0.12, ...CONCRETE } },
  },
  LANDING = { y: UP, thick: UP, ...CONCRETE, rail: { colour: BLACK, high: 1 } },
  acrossAt = z => [[44.6, z - 1.95], [46.6, z - 1.95], [46.6, z + 1.95], [44.6, z + 1.95]]; // prettier-ignore

/** Two stairs up to the doors of the upper floor; one down along the wall, in a court between a black rail and the house, to the two lower doors under a ledge. */
export const around = {
  services: { pipes: 0, boxes: 0, units: 0, hoods: 0, lights: 0, stairs: 0, seed: 53 },
  // The lawn falls away from the upper steps. A small level strip of flags supports both feet of the bench.
  aprons: [
    {
      outline: [
        [46.68, 35.48],
        [47.53, 35.48],
        [47.85, 35.8],
        [47.85, 41.88],
        [47.6, 42.33],
        [46.68, 42.33],
      ],
      y: LAWN,
      surface: 'grass',
      colour: 0x546042,
      wear: 0.35,
    },
    {
      outline: [
        [45.1, 13.65],
        [46.95, 13.65],
        [46.95, 16.05],
        [45.1, 16.05],
      ],
      y: SEAT_LEVEL,
      surface: 'flags',
      colour: 0xada79c,
      wear: 0.4,
    },
  ],
  areaways: [
    {
      ...{
        outline: [
          [44.6, 31.6],
          [46.5, 31.6],
          [46.5, 41.2],
          [44.6, 41.2],
        ],
        y: 0,
        top: LAND,
        open: [[45.5, 31.6]],
      },
      ...{ surface: 'concrete', colour: 0xa39d92, floor: { surface: 'flags', colour: 0x9d988e }, rail: { colour: BLACK } },
    },
  ],
  flights: [
    ...STAIRS.map(z => ({ ...FLIGHT, from: [50.9, z], to: [46.6, z] })),
    {
      from: [45.55, 31.6],
      to: [45.55, 35.9],
      y0: LAND,
      y1: 0,
      width: 1.8,
      steps: 14,
      rail: { at: [0.07, 0.93], colour: BLACK },
      surface: 'granite',
      colour: 0x654440,
    },
  ],
  decks: STAIRS.map(z => ({ ...LANDING, outline: acrossAt(z), open: [[44.6, z], [46.6, z]] })), // prettier-ignore
  things: [
    // what airs the rooms, on the flat roof of the wing, and the square stack that rises beside the box
    {
      thing: 'roofUnit',
      y: ANNEX,
      fans: 1,
      wide: 1.5,
      places: [
        [38.4, 20.5, LEFT],
        [40.8, 20.5, LEFT],
      ],
    },
    {
      thing: 'ventHood',
      y: ANNEX,
      places: [
        [38, 11, 0],
        [39.4, 11, 0],
        [38, 14, 0],
        [40, 36, 0],
      ],
    },
    { thing: 'ventHood', y: ANNEX, wide: 2.15, high: 5.95, neck: 0.88, of: 'stone', color: 0x897f70, places: [[24, 33.8, 0]] },
    // the rain's way down the walls to the lane and to the south
    {
      thing: 'drainpipe',
      high: roofAt(0) - 0.3,
      reach: 0.26,
      places: [
        [0, 0.2, RIGHT],
        [0, 32.1, RIGHT],
      ],
    },
    {
      thing: 'drainpipe',
      high: UP,
      reach: 0.12,
      places: [
        [0, 40.9, RIGHT],
        [1, 41.3, 0],
      ],
    },
    { thing: 'drainpipe', high: ANNEX, reach: 0.54, places: [[44.38, 41.3, 0]] },
    {
      thing: 'wallGlobe',
      y: 2.6,
      places: [
        [44.62, 35.3, LEFT],
        [44.62, 41, LEFT],
      ],
    },
    {
      thing: 'coolingBox',
      y: 3,
      places: [
        [44.62, 6.4, LEFT],
        [44.62, 7.9, LEFT],
      ],
    },
    // to the lane at the north-west corner
    {
      thing: 'wayBoard',
      y: 1.9,
      rows: ['SPOR SALONU >', '< İLERİ ARAŞTIRMA LABORATUVARI'],
      wide: 2.6,
      each: 0.36,
      high: 2.7,
      places: [[3.4, -3.4, Math.PI]],
    },
    {
      thing: 'slattedBench',
      wood: 0xb58d66,
      stone: 0xaca9a1,
      places: [{ x: 45.75, z: 14.85, y: SEAT_LEVEL, yaw: LEFT }],
    },
    {
      thing: 'settle',
      wide: 1.76,
      high: 0.415,
      deep: 0.46,
      wood: 0xc7ab88,
      wear: 0.5,
      legs: { wood: 0x524b46 },
      seat: { planks: 5 },
      arms: null,
      back: { filled: 'rails', count: 4, tall: 0.46, lean: 0.22 },
      places: [
        { x: 47.55, z: 37, y: LAWN, yaw: LEFT },
        { x: 47.55, z: 40.63, y: LAWN, yaw: LEFT },
      ],
    },
    {
      thing: 'leafTree',
      seed: 35,
      clear: 0.46,
      roots: 2,
      reach: 0.82,
      trunk: { bends: 0.23, bark: 0x6f6153 },
      limbs: { forks: 2, bends: 0.53 },
      leaves: { ...LEAVES, on: 'limbs.tips', wide: 1.14, high: 0.93 },
      crown: { ...LEAVES, wide: 1.47 },
      places: [
        { x: 46.65, z: 6, y: 1.45, high: 6.4, thick: 0.22, boughs: 8 },
        { x: 46.25, z: 17.5, y: 1.98, high: 7.1, thick: 0.25, boughs: 10 },
      ],
    },
    {
      thing: 'doorCanopy',
      shape: 'sloped',
      of: 'cloth',
      color: 0x965755,
      under: 0xd7cfc2,
      metal: 0xe2ded2,
      wide: 7.2,
      deep: 1.45,
      high: 3.62,
      rise: 0.35,
      thick: 0.065,
      held: 'brackets',
      posts: 0,
      lamps: 3,
      places: [[44.6, 37.43, LEFT]],
    },
  ],
};

/** How high the land lies before it, metres over its ground floor: for the page that shows a building by itself. */
export const street = LAND;
