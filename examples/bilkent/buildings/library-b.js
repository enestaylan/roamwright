/**
 * Library B. The single passage through the waist of the building joins the two large halls.
 * The university cutaways leave some slabs blank. Their partitions follow the adjoining reading floors.
 * Outlines of both blocks from OpenStreetMap contributors, ODbL, straightened in the shared frame.
 * @module
 */
import { crossing, libraryB, EAST_FLOORS, STUDY_ROWS } from '../data/library.js';
import { lattice, screens, shaft } from '../data/library-fronts.js';
import { forUse } from '../house-uses.js';
import { libraryPlan, passage, reading } from '../library.js';

const { name, y, cellars, colour, storeys } = libraryB;
const WHITE = 0xf4f6f6,
  SILVER = 0x999e9f,
  MARBLE = 0xc2bcb4;
const outline = [
  [3.65, 22.93],
  [40.8, 22.93],
  [40.8, -9.8],
  [14.95, -9.8],
  [14.95, -11.75],
  [20.9, -11.75],
  [20.9, -15.1],
  [39.1, -15.1],
  [39.1, -32],
  [33.3, -32],
  [33.3, -34.6],
  [9.9, -34.6],
  [9.9, -32.45],
  [3.65, -32.45],
  [3.65, -17.6],
  [5.5, -17.6],
  [5.5, -11.3],
  [10.5, -11.3],
  [10.5, -9.8],
  [3.65, -9.8],
];
const ENTRY = {
  at: [11.65, 22.93],
  name: 'main',
  wide: 1.8,
  high: 2.4,
  leaves: 2,
  look: { color: WHITE, of: 'iron', panes: [1, 1], handle: 'pull' },
  glazed: { wide: 6.1, high: 3.1, across: 7, up: 3, frame: WHITE, bar: 0.08 },
};
const STAIRS = [
  { area: [4.35, -8.85, 7.92, -3.25], up: '-z', turns: 1, surface: 'granite', colour: MARBLE },
  { area: [6.2, -30.9, 9.55, -25], up: '-z', turns: 1, surface: 'granite', colour: MARBLE },
];

// The multimedia floor has thirteen rooms for groups and four for screenings. They all open on the common hall.
const groups = end => {
  const { first, many, aisle } = STUDY_ROWS[end];
  return {
    cut: 'x',
    into: many,
    parts: Array.from({ length: many }, (_, i) => ({
      name: 'group' + (first + i),
      use: 'seminarRoom',
      doors: [i === many - 1 ? aisle : 'multimedia'],
    })),
  };
};
const media = {
  cut: 'z',
  at: [-4.8, 17.8],
  parts: [
    groups('north'),
    {
      cut: 'x',
      at: [36.4],
      parts: [
        reading('multimedia', 'foyer', {
          things: [
            {
              thing: 'wallScreen',
              y: 1.85,
              places: [
                [16.11, 3.3, Math.PI / 2],
                [16.11, 4.85, Math.PI / 2],
              ],
            },
            { thing: 'receptionDesk', wide: 3.4, places: [[17.8, 4.2, Math.PI / 2]] },
            { thing: 'swivelChair', places: [[16.9, 4.4, Math.PI / 2]] },
          ],
        }),
        {
          cut: 'z',
          at: [-1.5, 14.5],
          parts: [
            { name: 'northAisle', sides: { multimedia: 'open' } },
            { cut: 'z', into: 4, part: { name: 'video', use: 'computerRoom', doors: ['multimedia'] } },
            { name: 'southAisle', sides: { multimedia: 'open' } },
          ],
        },
      ],
    },
    groups('south'),
  ],
};
// The side of the reserve hall is inferred. Its low oak counter meets the wall by the stacks.
const WEST = -Math.PI / 2;
const reserveDesk = {
  things: [
    { thing: 'receptionDesk', wide: 3.6, high: 1.1, color: 0xbd8856, every: 1.8, places: [[19.6, 20.88, WEST]] },
    { thing: 'swivelChair', places: [[20.55, 20.23, WEST]] },
    {
      thing: 'bookStack',
      wide: 3.6,
      places: [
        [22.3, 20.88, WEST],
        [24.4, 20.88, WEST],
      ],
    },
    {
      thing: 'roomSign',
      plate: { wide: 0.48, high: 0.19, from: 0.9, color: 0x452820, second: 0x452820 },
      name: { text: 'YÜKSEK SESLE\nKONUŞMAYINIZ', high: 0.026, color: 0xfff7ef },
      under: { text: 'SILENCE IS GOLDEN', high: 0.019 },
      places: [[19.199, 21.16, WEST]],
    },
    {
      thing: 'roomSign',
      plate: { wide: 1, high: 0.22, from: 2.92, thick: 0.045, color: 0x725044, band: 0 },
      name: { text: 'Reserve', high: 0.087, color: 0xfff7ef },
      under: { text: '' },
      places: [[19.61, 22.18, WEST]],
    },
  ],
};
const west = i => {
  const { west: name, use } = EAST_FLOORS[i];
  return {
    cut: 'z',
    at: [8.6, 15.1],
    parts: [
      {
        name: 'landing',
        sides: { foyer: 'open' },
        doors: i === cellars + 1 ? [{ at: crossing.to, ...passage }] : [],
        things: [{ thing: 'paddedBench', places: [[4.25, 4.4, Math.PI / 2]] }],
      },
      { name: 'wc', ...forUse('washroom'), doors: ['foyer'] },
      {
        name,
        ...forUse(use),
        doors: ['foyer'],
        ...(name === 'copyShop' ? { things: [{ thing: 'widePrinter', places: [[5, 19, Math.PI / 2]] }] } : {}),
      },
    ],
  };
};
const floor = i => {
  const { north, south } = EAST_FLOORS[i];
  return {
    cut: 'z',
    at: [-15.1, -9.8],
    parts: [
      reading(north, 'link'),
      { name: 'link', sides: { foyer: 'open' }, things: [{ thing: 'journalRack', places: [[18.5, -12.1, Math.PI]] }] },
      {
        cut: 'x',
        at: [8.5, 16],
        parts: [
          west(i),
          {
            name: 'foyer',
            doors: i === cellars ? [ENTRY] : [],
            things: [
              {
                thing: 'paddedBench',
                places: [
                  [15.46, 14, -Math.PI / 2],
                  [15.46, 17, -Math.PI / 2],
                ],
              },
              {
                thing: 'pottedPlant',
                places: [
                  [9.32, 21.8],
                  [15.12, 21.8],
                ],
              },
            ],
          },
          south === 'multimedia' ? media : reading(south, 'foyer', south === 'reserve' ? reserveDesk : undefined),
        ],
      },
    ],
  };
};
/** The east block has a stair at either end and a lift off the landing of the bridge. */
export default {
  ...libraryPlan,
  name,
  y,
  cellars,
  outline,
  front: {
    wall: { surface: 'travertine', colour, wear: 0.18 },
    windows: lattice,
    crown: { kind: 'parapet', high: 1.12, out: 0.1, surface: 'stone', colour },
  },
  fronts: [...screens, { near: crossing.to, windows: null }, { near: [12, -10.5], windows: null }, { near: [10.5, -10.5], windows: null }],
  lifts: [{ area: [4.4, 5.75, 6.9, 8.25], door: '+x', wide: 1.1 }],
  storeys: storeys.map((height, i) => ({ height, stairs: i === storeys.length - 1 ? [] : STAIRS, rooms: floor(i) })),
};

const PAVING = { surface: 'flags', colour: MARBLE };
const rail = { colour: SILVER, high: 0.92 };
const foot = -1;

/** The stair faces the path. The side ramp comes up from the lower walk between the libraries. */
export const around = {
  colonnades: [
    {
      line: [
        [23.1, 22.91],
        [34.8, 22.91],
      ],
      column: shaft,
      foot: -1.2,
      high: 11.9,
      every: 10,
      beam: null,
      colour: 0xe3e1dc,
      surface: 'render',
    },
  ],
  aprons: [
    {
      outline: [
        [1.1, 23.45],
        [1.1, 26.9],
        [8.9, 26.9],
        [8.9, 27.35],
        [14.4, 27.35],
        [14.4, 22.93],
        [3.65, 22.93],
        [3.65, 23.45],
      ],
      y: 0,
      ...PAVING,
    },
    {
      outline: [
        [7.5, 29.95],
        [7.5, 32.2],
        [15.8, 32.2],
        [15.8, 29.95],
      ],
      y: foot,
      ...PAVING,
    },
  ],
  flights: [{ from: [11.65, 29.95], to: [11.65, 27.35], y0: foot, y1: 0, width: 5.5, steps: 8, rail, ...PAVING }],
  ramps: [{ from: [2.3, 10.8], to: [2.3, 23.45], y0: foot, y1: 0, width: 1.9, rail, ...PAVING }],
};

/** The relief wall, the walk back to A and the second-floor study rooms. */
export const views = [
  { name: 'front', eye: [11.4, 1, 38.5], look: [11.65, 4, 22.93] },
  { name: 'bridge', eye: [12.6, 5.15, 2.1], look: [1, 5, 2.1] },
  { name: 'media', eye: [19, 8.76, 8], look: [32, 8.6, 4] },
];
