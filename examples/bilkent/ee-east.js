/**
 * The east front of EE, seen from the car park (north/89, 90, 94): stone below with small windows and the glass round the door, three bays of balconies in white frames over it, and two strips of
 * glazing from the ground to the roof between them. Metres along the wall from its left end as seen from outside, which is the southern one.
 *
 * @module
 */
const WHITE = { surface: 'paint', colour: 0xe9eae5, wear: 0.12 }, // the frames round the bays, the slabs and the wall behind them
  STEEL = 0xb4bdc2,
  FRAME = 0xe0e4e4,
  PANEL = { surface: 'paint', colour: 0xaac9d8, sunk: true }; // blue-grey, in the plane of the glass

const EAST = [48, -11];

// The two strips. Their windows stand across the floors, as far over one as under it, but for the lowest two.
const STRIPS = { at: [13.1, 26.9], width: 2.1, sunk: 0.4, frame: FRAME, under: PANEL };

// The doors onto the balconies: a leaf, and a pane beside it, broader in the middle of a bay, where it is two.
const LEAF = { wide: 0.95, sash: 0 },
  LEAF_LEFT = { wide: 2.3, lights: [LEAF, { wide: 1.35 }] },
  LEAF_RIGHT = { wide: 2.3, lights: [{ wide: 1.35 }, LEAF] },
  BROAD_LEFT = { wide: 3.2, lights: [LEAF, { wide: 1.125 }, { wide: 1.125 }] },
  BROAD_RIGHT = { wide: 3.2, lights: [{ wide: 1.125 }, { wide: 1.125 }, LEAF] },
  MIDDLE_LEFT = { wide: 2.9, lights: [LEAF, { wide: 0.975 }, { wide: 0.975 }] };

const BALCONIES = {
  at: [
    { from: 0.5, wides: [3.2, 4.1, 3.2], doors: [LEAF_RIGHT, BROAD_RIGHT, LEAF_LEFT] },
    { from: 15.35, wides: [2.8, 3.7, 2.8], doors: [LEAF_RIGHT, MIDDLE_LEFT, LEAF_LEFT] },
    { from: 30.2, wides: [3.2, 4.1, 3.2], doors: [LEAF_RIGHT, BROAD_LEFT, LEAF_LEFT] },
  ],
  ...{ depth: 1.3, from: -1, kinds: 'tubes', ...WHITE, iron: STEEL, back: WHITE, surround: { thick: 0.26 } },
  dividers: { every: 0.16, colour: 0xb4b8bb },
  downlight: { colour: 0xb9bab4, wide: 0.22 },
  door: { high: 2.6, frame: FRAME, bar: 0.05, sunk: 0.14, post: true },
};

// Three panes over one another, the middle one opens.
const SMALL = { width: 0.95, sill: 0.85, head: 3.55, sunk: 0.3, frame: FRAME, lights: [{ rows: [0.3, 0.45, 0.25], sash: 1 }] };

// Round the door and over it: broad panes, and narrow ones with a sash between two others.
const FIXED = { wide: 1.35 },
  NARROW = { wide: 0.95, rows: [0.32, 0.38, 0.3], sash: 1 },
  GLASS = { rows: [2.4, 1.1] }, // a pane as high as the door, one over it
  OVER_DOOR = { frame: FRAME, sunk: 0.35, post: true, sill: 0.85, head: 3.55 },
  BESIDE_DOOR = { ...OVER_DOOR, sill: 0.08, head: 3.6 };

/** What the wall says for itself in the plan's `fronts`: its balconies, the strips, and the windows of each storey under them. */
export const EASTERN_FRONT = [
  { near: EAST, windows: { at: [{ ...STRIPS, sill: 3.3, head: 1.55, span: 2, panes: [1, 2] }] }, balconies: BALCONIES },
  { near: EAST, storeys: [5], windows: null },
  { near: EAST, storeys: [4], windows: { at: [{ ...STRIPS, sill: 3.15, head: 3.45, span: 2, panes: [1, 3] }] } },
  {
    near: EAST,
    storeys: [2],
    windows: {
      at: [{ ...STRIPS, sill: 0.6, head: 1.8, panes: [1, 1] }],
      rows: [{ at: [{ ...STRIPS, sill: 3.3, head: 1.55, span: 2, panes: [1, 2] }] }],
    },
  },
  {
    near: EAST,
    storeys: [1],
    windows: {
      at: [
        { ...SMALL, at: [2.1, 6.5, 10.9, 31, 34.9, 39.1] },
        { ...STRIPS, sill: 1.65, head: 2.75, panes: [1, 1] },
        { ...OVER_DOOR, at: 17, width: 2.45, lights: [FIXED, NARROW] },
        { ...OVER_DOOR, at: 20, width: 3.1, lights: [NARROW, { wide: 1.1, rows: [0.32, 0.68] }, NARROW] },
        { ...OVER_DOOR, at: 23.2, width: 2.45, lights: [NARROW, FIXED] },
      ],
    },
  },
  {
    near: EAST,
    storeys: [0],
    windows: {
      at: [
        { ...SMALL, at: [3.5, 9.5], sill: 0.08, head: 3.6, lights: [{ rows: [0.22, 0.24, 0.32, 0.22], sash: 1 }] },
        { ...SMALL, at: [31.7, 37.7], sill: 1.8, head: 3.6, lights: [{ rows: [1, 1], sash: 1 }] },
        { ...STRIPS, sill: 0.1, head: 3.6, panes: [1, 3] },
        { ...BESIDE_DOOR, at: 17.2, width: 2.4, lights: [GLASS, GLASS] },
        { ...BESIDE_DOOR, at: 23.45, width: 1.5, lights: [GLASS] },
        { ...BESIDE_DOOR, at: 20.6, width: 3, sill: 2.62, panes: [1, 1] },
      ],
    },
  },
];

/** The department's two lines over the door, Turkish and English, and its two letters beside it, of pale blue steel (north/89, 94). */
export const EASTERN_NAME = [
  ['ELEKTRİK VE ELEKTRONİK MÜHENDİSLİĞİ BÖLÜMÜ', 0.23, -8.28],
  ['DEPARTMENT OF ELECTRICAL AND ELECTRONICS ENGINEERING', 0.2, -8.62],
  ['EE', 0.24, -9.75, -10.45], // on the pier left of the door
].map(([text, high, y, z = -11.7]) => ({ thing: 'wallName', text, high, color: 0x93abc8, y, places: [[48.04, z, Math.PI / 2]] }));
