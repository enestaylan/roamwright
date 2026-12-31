/**
 * The east front of EE, seen from the car park (north/89, 90, 94): stone below with small windows and the glass round the door, three bays of balconies in white frames over it, and two strips of
 * glazing from the ground to the roof between them. Metres along the wall from its left end as seen from outside, which is the southern one.
 *
 * @module
 */
const WHITE = { surface: 'paint', colour: 0xe9eae5, wear: 0.12 }, // the frames round the bays, the slabs and the wall behind them
  STEEL = 0xb4bdc2,
  FRAME = 0xe0e4e4,
  PANEL = { surface: 'paint', colour: 0xa9c5cf, sunk: true }; // blue-grey, in the plane of the glass

const EAST = [48, -11];

// The two strips. Their windows stand across the floors, as far over one as under it, but for the lowest two.
const STRIPS = [13.1, 26.9],
  strips = words => STRIPS.map(at => ({ width: 2.1, sunk: 0.4, frame: FRAME, under: PANEL, ...words, at }));

const LEAF = { wide: 0.95, sash: 0 }, // of a balcony's door
  // a pane beside it, broader in the middle of a bay, where it is two
  door = (wide, fixed, isLeft) => ({ wide, lights: isLeft ? [LEAF, ...fixed] : [...fixed, LEAF] }),
  outer = isLeft => door(2.3, [{ wide: 1.35 }], isLeft),
  middle = (wide, isLeft) => door(wide, [{ wide: wide / 2 - 0.475 }, { wide: wide / 2 - 0.475 }], isLeft),
  bay = (from, [side, broad], wide, isLeft) => [
    { at: from + side / 2, wide: side, door: outer(false) },
    { at: from + side + broad / 2, wide: broad, door: middle(wide, isLeft) },
    { at: from + side * 1.5 + broad, wide: side, door: outer(true) },
  ];

const BALCONIES = {
  at: [...bay(0.5, [3.2, 4.1], 3.2, false), ...bay(15.35, [2.8, 3.7], 2.9, true), ...bay(30.2, [3.2, 4.1], 3.2, true)],
  ...{ depth: 1.3, from: 0, kinds: 'tubes', ...WHITE, iron: STEEL, back: WHITE, surround: { thick: 0.26 } },
  dividers: { every: 0.16, colour: 0xb4b8bb },
  downlight: { colour: 0xb9bab4, wide: 0.22 },
  door: { high: 2.6, frame: FRAME, bar: 0.05, sunk: 0.14, post: true },
};

// Three panes over one another, the middle one opens.
const SMALL = {
    width: 0.95,
    sill: 0.7,
    head: 3.3,
    sunk: 0.3,
    frame: FRAME,
    under: undefined,
    lights: [{ rows: [0.3, 0.45, 0.25], sash: 1 }],
  },
  small = (at, words) => at.map(each => ({ ...SMALL, ...words, at: each })),
  // over the door: broad panes, and narrow ones with a sash between two others
  FIXED = { wide: 1.35 },
  NARROW = { wide: 0.95, rows: [0.32, 0.38, 0.3], sash: 1 },
  ROUND_DOOR = { frame: FRAME, sunk: 0.35, under: undefined, post: true };

/** What the wall says for itself in the plan's `fronts`: its balconies, the strips, and the windows of each storey under them. */
export const EASTERN_FRONT = [
  { near: EAST, windows: { at: strips({ sill: 2.3, head: 0.7, span: 2, panes: [1, 2] }) }, balconies: BALCONIES },
  { near: EAST, storeys: [5], windows: null },
  { near: EAST, storeys: [4], windows: { at: strips({ sill: 2.3, head: 2.2, span: 2, panes: [1, 3] }) } },
  {
    near: EAST,
    storeys: [1],
    windows: {
      at: [
        ...small([2.1, 6.5, 10.9, 31, 34.9, 39.1]),
        ...strips({ sill: 1.1, head: 3.05, lights: [{ rows: [0.43, 0.57], sash: 0 }] }),
        ...[
          { at: 17, width: 2.45, lights: [FIXED, NARROW] },
          { at: 20, width: 3.1, lights: [NARROW, { wide: 1.1, rows: [0.32, 0.68] }, NARROW] },
          { at: 23.2, width: 2.45, lights: [NARROW, FIXED] },
        ].map(window => ({ ...ROUND_DOOR, sill: 0.55, head: 3.25, ...window })),
      ],
      rows: [{ at: strips({ sill: 3.7, head: 0.7, span: 2, panes: [1, 1] }) }],
    },
  },
  {
    near: EAST,
    storeys: [0],
    windows: {
      at: [
        ...small([3.5, 9.5], { sill: 0.2, lights: [{ rows: [0.22, 0.24, 0.32, 0.22], sash: 1 }] }),
        ...small([31.7, 37.7], { sill: 1.75, head: 3.25, lights: [{ rows: [1, 1], sash: 1 }] }),
        ...strips({ sill: 0.1, head: 3.4, panes: [1, 3] }),
        // glass to both sides of the door and over it
        { ...ROUND_DOOR, at: 17.2, width: 2.4, sill: 0.08, head: 3.45, lights: [{ rows: [2.4, 0.95] }, { rows: [2.4, 0.95] }] },
        { ...ROUND_DOOR, at: 23.45, width: 1.5, sill: 0.08, head: 3.45, lights: [{ rows: [2.4, 0.95] }] },
        { ...ROUND_DOOR, at: 20.6, width: 3, sill: 2.62, head: 3.45, panes: [1, 1] },
      ],
    },
  },
];

/** The department's two lines over the door, Turkish and English, and its two letters beside it, of pale blue steel (north/89, 94). */
export const EASTERN_NAME = [
  ['ELEKTRİK VE ELEKTRONİK MÜHENDİSLİĞİ BÖLÜMÜ', 0.23, -4.5],
  ['DEPARTMENT OF ELECTRICAL AND ELECTRONICS ENGINEERING', 0.2, -4.84],
  ['EE', 0.24, -5.6, -10.45], // on the pier left of the door
].map(([text, high, y, z = -11.7]) => ({ thing: 'wallName', text, high, color: 0x93abc8, y, places: [[48.04, z, Math.PI / 2]] }));
