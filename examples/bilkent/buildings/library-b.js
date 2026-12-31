/**
 * Library B. The single passage through the waist of the building joins the two large halls.
 * The university cutaways leave some slabs blank. Their partitions follow the adjoining reading floors.
 * Outlines of both blocks from OpenStreetMap contributors, ODbL, straightened in the shared frame.
 * @module
 */
import { crossing, libraryB, EAST_FLOORS, STUDY_ROWS } from '../data/library.js';
import { artRoom, booth, boothDoor, CORE, FRAMED, longStacks, multimedia } from '../data/library-east.js';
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

// The numbers run on from the rooms along the west wall to those along the south wall.
const [FIRST_SOUTH, LAST] = STUDY_ROWS,
  SOUTH_ROW = 20.06; // the line of the last wall in the western row

const study = (number, hall = 'multimedia') => ({
  ...booth,
  name: 'group' + number,
  sides: { [hall]: FRAMED },
  doors: [{ to: hall, ...boothDoor }],
});
/** The second floor south of the passage: one hall round a closed core, with a room for a group at every window. */
const media = {
  cut: 'x',
  at: [8],
  parts: [
    {
      cut: 'z',
      at: [8.6],
      parts: [
        {
          name: 'landing',
          sides: { multimedia: 'open' },
          things: [{ thing: 'paddedBench', places: [[4.25, 4.1, Math.PI / 2]] }],
        },
        {
          cut: 'z',
          into: FIRST_SOUTH - 1,
          // the last of them opens on the end of the hall between the two rows
          parts: Array.from({ length: FIRST_SOUTH - 1 }, (_, i) => study(i + 1, i === FIRST_SOUTH - 2 ? 'southAisle' : 'multimedia')),
        },
      ],
    },
    {
      cut: 'z',
      at: [SOUTH_ROW],
      parts: [
        {
          inset: CORE,
          parts: [
            {
              cut: 'x',
              at: [24.6],
              parts: [
                { name: 'wc', ...forUse('washroom'), doors: [{ to: 'multimedia', at: [21.4, 6.6] }] },
                { name: 'mediaCafe', ...forUse('cafe'), doors: [{ to: 'multimedia', at: [31, 5.6] }] },
              ],
            },
            { ...multimedia, name: 'multimedia' },
          ],
        },
        {
          cut: 'x',
          at: [9.6],
          parts: [
            { name: 'southAisle', sides: { multimedia: 'open' }, floor: multimedia.floor, wall: multimedia.wall },
            {
              cut: 'x',
              into: LAST - FIRST_SOUTH + 1,
              parts: Array.from({ length: LAST - FIRST_SOUTH + 1 }, (_, i) => study(FIRST_SOUTH + i)),
            },
          ],
        },
      ],
    },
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
        things: [{ thing: 'paddedBench', places: [[4.25, 4.1, Math.PI / 2]] }],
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
const HALLS = [longStacks('A  D', { power: 1.1 }), longStacks('E  JL'), artRoom, longStacks('JN  PM')];
const floor = i => {
  const { north, south } = EAST_FLOORS[i],
    isMedia = south === 'multimedia';
  return {
    cut: 'z',
    at: [-15.1, -9.8],
    parts: [
      reading(north, 'link', HALLS[i]),
      {
        name: 'link',
        sides: { [isMedia ? 'multimedia' : 'foyer']: 'open' },
        things: [{ thing: 'journalRack', places: [[18.5, -12.1, Math.PI]] }],
      },
      isMedia
        ? media
        : {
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
              reading(south, 'foyer', south === 'reserve' ? reserveDesk : undefined),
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
  { name: 'media', eye: [25.4, 8.76, 8.2], look: [40, 8.3, 14.5] },
  { name: 'basement stacks', eye: [12, -1.7, -25], look: [36, -2, -25] },
  { name: 'ground stacks', eye: [12, 1.65, -25], look: [36, 1.35, -25] },
  { name: 'art room', eye: [9.6, 5.15, -19.2], look: [30, 4.4, -23.5] },
  { name: 'second stacks', eye: [12, 8.75, -25], look: [36, 8.4, -25] },
  { name: 'booths', eye: [14.2, 8.75, 18.8], look: [8.6, 8.3, 7] },
  { name: 'media windows', eye: [32.4, 8.75, 1.4], look: [40, 8.2, -3.5] },
];
