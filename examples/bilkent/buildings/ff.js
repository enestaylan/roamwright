/**
 * Art, design and architecture, FF (OpenStreetMap way 194749203; map data © OpenStreetMap contributors, ODbL). [0, 0] is the head of its inner corner's north side.
 * Known: outline, the two doors in the inner corner under the round loggia, the door on the east, the entrance hall (terrazzo, a porter's desk of wood, pale green
 * pillars, a red-orange stair, a wall of blue panels), corridors to the east and the south, a café beside it, numbers from B06 to 318. Guessed: the other walls.
 *
 * @module
 */
import { roomsTold } from 'roamwright/geometry/premises/rooms-told.js';
import { roundLoggia } from 'roamwright/geometry/premises/round-loggia.js';
import { terrace } from '../around/ff-terrace.js';
import { STUDIOS } from '../dress.js';

const LEFT = Math.PI / 2,
  RIGHT = -LEFT,
  RED = 0xd4512a,
  BLUE = 0x2f5f9a,
  PILLAR = 0xb9cdb4,
  STEEL = 0x1d1e20,
  BEIGE = 0xd3c5a6,
  GREEN = 0x2f6b4a;

const TERRAZZO = { surface: 'granite', colour: 0x66676a, wear: 0.15 },
  BARE = { surface: 'concrete', colour: 0x9a978f },
  ROUGH = { surface: 'render', colour: 0xebe9e3 };

const MAIN = { area: [3.2, 18.6, 8.4, 22], up: '+x', turns: 1, wide: 1.6, surface: 'granite', colour: 0x6a6a6c, rail: { colour: RED } },
  SOUTH = { area: [-3.9, 53.4, -0.3, 59.4], up: '+z', turns: 1, wide: 1.6, surface: 'granite', colour: 0x8b8880, rail: { colour: STEEL } },
  EAST = { area: [40.4, 17.4, 44, 23], up: '+z', turns: 1, wide: 1.6, surface: 'granite', colour: 0x8b8880, rail: { colour: STEEL } };

// The walls of a storey, alike in all four: the hall in the corner, a corridor from it to the east and one to the south, and rooms along both. `sign` is a door's number.
const WALLS = {
  cut: 'x',
  at: [-7.8],
  parts: [
    {
      cut: 'z',
      at: [29.8, 36, 38.8],
      parts: [
        { name: 'film', doors: [{ to: 'hall', along: 0.5, wide: 1.8, leaves: 2, sign: 20 }] },
        {
          cut: 'x',
          at: [-17.7],
          parts: [
            { name: 'store', doors: ['crossing'], use: 'supplyRoom' },
            { name: 'south1', doors: [{ to: 'corridorSouth', along: 0.3, wide: 1.1, sign: 31 }] },
          ],
        },
        { name: 'crossing', sides: { corridorSouth: 'open' }, floor: TERRAZZO },
        {
          cut: 'x',
          at: [-21.5],
          parts: [
            { name: 'west', doors: [{ to: 'crossing', along: 0.7, wide: 1.1, sign: 35 }] },
            {
              cut: 'z',
              at: [51],
              parts: [
                { name: 'south2', doors: [{ to: 'corridorSouth', along: 0.3, wide: 1.6, leaves: 2, sign: 32 }] },
                { name: 'south3', doors: [{ to: 'corridorSouth', along: 0.3, wide: 1.1, sign: 33 }] },
              ],
            },
          ],
        },
      ],
    },
    {
      cut: 'z',
      at: [5.4, 23.6],
      parts: [
        {
          cut: 'x',
          at: [14, 17.4, 30.7],
          parts: [
            { name: 'north1', doors: [{ to: 'hall', along: 0.5, wide: 1.6, leaves: 2, sign: 1 }] },
            { name: 'north2', doors: [{ to: 'corridorEast', along: 0.5, wide: 0.9, sign: 2 }] },
            { name: 'north3', doors: [{ to: 'corridorEast', along: 0.3, wide: 1.1, sign: 3 }] },
            { name: 'north4', doors: [{ to: 'corridorEast', along: 0.3, wide: 1.1, sign: 4 }] },
          ],
        },
        {
          cut: 'x',
          at: [9],
          parts: [
            { name: 'hall', floor: TERRAZZO },
            {
              cut: 'z',
              at: [8.4],
              parts: [
                { name: 'corridorEast', use: 'studyCorridor', sides: { hall: 'open' }, floor: TERRAZZO },
                {
                  cut: 'x',
                  at: [16, 24, 32, 39.4],
                  parts: [
                    { name: 'cafe', use: 'cafe', floor: { surface: 'wood', colour: 0x8a6440 }, doors: ['corridorEast'] },
                    ...[11, 12, 13].map((sign, i) => ({
                      name: `studio${i + 1}`,
                      doors: [{ to: 'corridorEast', along: 0.5, wide: 1.6, leaves: 2, sign }],
                    })),
                    { name: 'eastStairs', sides: { corridorEast: 'open' }, floor: TERRAZZO },
                  ],
                },
              ],
            },
          ],
        },
        {
          cut: 'x',
          at: [-4.8],
          parts: [
            { name: 'corridorSouth', use: 'studyCorridor', sides: { hall: 'open' }, floor: TERRAZZO },
            {
              cut: 'z',
              at: [32, 40.2, 48.3],
              parts: [
                ...[21, 22, 23].map((sign, i) => ({ name: `east${i + 1}`, doors: [{ to: 'corridorSouth', along: 0.3, wide: 1.1, sign }] })),
                {
                  name: 'southStairs',
                  doors: [{ to: 'corridorSouth', at: [-4.8, 51], wide: 1.8, high: 2.4, kind: 'open' }],
                  floor: TERRAZZO,
                },
              ],
            },
          ],
        },
      ],
    },
  ],
};
const STOREY = { height: 4.1, stairs: [MAIN, SOUTH, EAST] };

const WASHROOM = {
  use: 'washroom',
  floor: { surface: 'tile', colour: 0xa9aaa6 },
  wall: { surface: 'tile', colour: 0xe4e4e0, dado: null, skirting: null },
};
const drawing = { use: 'drawingStudio' },
  office = { use: 'office', floor: { surface: 'wood', colour: 0x9a7650 } },
  seminar = { use: 'seminarRoom' };
const COLUMNS = {
  columns: {
    at: [
      [-5, 20.6],
      [0.4, 20.6],
      [2.6, 14.6],
      [2.6, 8.6],
    ],
    wide: 0.45,
    surface: 'paint',
    colour: PILLAR,
  },
};
// The hall of a storey: what hangs in all four of them, and what is its own.
const HALL = { ceiling: ROUGH, ...COLUMNS },
  HUNG = [
    { thing: 'framedPicture', shows: 'fields', wide: 2.6, high: 1.7, broad: 0, mount: 0, y: 1.1, places: [[-2.8, 23.46, Math.PI]] },
    {
      thing: 'framedPicture',
      shows: 'poster',
      wide: 1.2,
      high: 1.7,
      broad: 0,
      mount: 0,
      y: 1.1,
      places: [
        [0.2, 23.46, Math.PI],
        [1.7, 23.46, Math.PI],
      ],
    },
    {
      thing: 'noticeBoard',
      wide: 1.8,
      y: 0.95,
      places: [[-7.66, 18.6, LEFT]],
    },
    { thing: 'noticeBoard', wide: 1.4, y: 0.95, places: [[-6.98, 17.65, 0]] },
    { thing: 'radiator', places: [[1.614, 9, LEFT]] },
    {
      thing: 'pottedPlant',
      wide: 0.5,
      places: [
        [8.4, 9.2, 0],
        [2, 22.9, 1],
      ],
    },
    { thing: 'extinguisher', y: 0.45, places: [[-7.66, 23, LEFT]] },
    { thing: 'wallClock', wide: 0.4, y: 3.2, places: [[1.654, 9.2, LEFT]] },
    { thing: 'sortingBins', places: [[4.4, 23.2, Math.PI]] },
  ],
  // on the wall that is glass before the coffee house
  PLANS = {
    ...{ thing: 'framedPicture', shows: 'plan', wide: 0.84, high: 1.18, broad: 0, mount: 0, y: 1 },
    places: [10.6, 11.6, 12.6].map(z => [8.86, z, RIGHT]),
  };

const OUTLINE = [
  [0, 0],
  [0, 5.4],
  [1.3, 5.4],
  [1.3, 17.3],
  [-8.8, 17.3],
  [-8.8, 15.2],
  [-26.8, 15.2],
  [-26.8, 29.8],
  [-17.7, 29.8],
  [-17.7, 33.1],
  [-29.3, 33.1],
  [-29.3, 47.5],
  [-21.5, 47.5],
  [-21.5, 64.3],
  [-7.8, 64.3],
  [-7.8, 60.5],
  [0.6, 60.5],
  [0.6, 48.3],
  [7.2, 48.3],
  [7.2, 23.6],
  [46.6, 23.6],
  [46.6, 15.4],
  [54.9, 15.4],
  [54.9, 5.5],
  [47.4, 5.5],
  [47.4, -3],
  [30.7, -3],
  [30.7, -11.7],
  [17.4, -11.7],
  [17.4, -2.8],
  [14, -2.8],
  [14, -10.4],
  [0, -10.4],
];

/** The house as a plan. */
export default {
  name: 'Güzel Sanatlar, Tasarım ve Mimarlık Fakültesi (FF)',
  at: [-18.5, 343.6],
  y: 17.9,
  turn: -0.0297,
  outline: OUTLINE,
  cellars: 1,
  style: {
    ...STUDIOS,
    floor: BARE,
    // white as everywhere in the house, and grey at the height of elbows, bags and rolled drawings
    wall: {
      ...{ surface: 'paint', colour: 0xe9e7df, wear: 0.25 },
      dado: { high: 1.05, colour: 0xc9c8c1, wear: 0.25, line: { colour: 0x8d8f8e } },
      ...{ skirting: { colour: 0x3d3e40 }, casing: { colour: 0x33475c } },
    },
    ceiling: ROUGH,
    door: { color: 0x33475c },
    rail: { high: 1, colour: RED, hand: STEEL },
    lamps: { every: 3.4, power: 0.95 },
  },
  front: {
    wall: { surface: 'render', colour: BEIGE, wear: 0.3 },
    windows: { every: 3.1, width: 0.8, group: 2, gap: 0.25, sill: 0.8, head: 3, panes: [1, 2], frame: STEEL },
    base: { high: 0.6, out: 0.05, surface: 'stone', colour: 0x8a8175 },
    crown: { high: 0.5, out: 0.7, surface: 'metal', colour: 0x4b3b30, kind: 'eave' },
  },
  // red tiles, a hipped roof over each wing
  roof: { kind: 'pitched', slope: 0.3, eave: 0.7, surface: 'pantiles', colour: 0xa4553c, parts: 'wings', gutter: true },
  fronts: [
    { near: [-29.3, 40], storeys: [1], windows: null }, // blind panels to the hill
    { near: [-14.6, 64.3], windows: null },
    { near: [0.6, 55], glazed: { across: 6, up: 2, frame: STEEL } }, // the tall strip of the south stair
  ],
  storeys: [
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          north1: { use: 'pottery' },
          north2: { use: 'supplyRoom' },
          north3: { use: 'workshop' },
          north4: { use: 'modelShop' },
          film: { use: 'photoStudio', wall: { surface: 'paint', colour: 0x3a3a3c } },
          cafe: { use: 'supplyRoom', floor: BARE },
          studio1: { use: 'sculptureStudio' },
          studio2: { use: 'printShop' },
          studio3: { use: 'pottery' },
          south1: { use: 'photoStudio' },
          south2: { use: 'workshop' },
          south3: { use: 'supplyRoom' },
          west: { use: 'modelShop' },
          east1: { use: 'computerRoom' },
          east2: { use: 'computerRoom' },
          east3: { use: 'supplyRoom' },
          hall: { ...HALL, things: [...HUNG, PLANS, { thing: 'lockers', places: [[1.7, 11.5, Math.PI / 2]], across: 12, tiers: 2 }] },
        },
        { signs: 'FF-B' },
      ),
    },
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          north1: { use: 'gallery', floor: { surface: 'wood', colour: 0xa98a62 } },
          north2: WASHROOM,
          north3: drawing,
          north4: seminar,
          film: { use: 'classroom' },
          // a few steps up behind a low wall, as seen; its own door leads out to the terrace
          cafe: {
            sides: { hall: 'open' },
            floor: TERRAZZO,
            raised: {
              area: [10.2, 9.9, 15.92, 21.6],
              steps: [
                { at: [10.2, 17.4], wide: 2 },
                { at: [14.6, 21.6], wide: 1.6 },
              ],
            },
            doors: [{ at: [15, 23.6], wide: 1.6, leaves: 2, look: { color: STEEL, panes: true }, name: 'terrace' }],
          },
          studio1: drawing,
          studio2: drawing,
          studio3: { use: 'computerRoom' },
          south1: seminar,
          south2: drawing,
          south3: office,
          west: drawing,
          east1: office,
          east2: office,
          east3: seminar,
          eastStairs: { doors: [{ at: [46.6, 21], wide: 1.6, leaves: 2, look: { color: STEEL, panes: true }, name: 'east' }] },
          hall: {
            ...HALL,
            things: [
              ...HUNG,
              // the porter’s desk of wood at the side of the doors, with what is on it
              { thing: 'receptionDesk', color: 0x8a5c38, places: [[7.4, 14.9, RIGHT]] },
              { thing: 'monitor', y: 0.74, places: [[7.55, 14.2, LEFT]] },
              { thing: 'papers', y: 0.74, places: [[7.5, 15.2, 0.3]] },
              { thing: 'deskPhone', y: 0.74, places: [[7.6, 15.7, LEFT]] },
              { thing: 'teaGlass', y: 0.74, places: [[7.5, 14.7, 0]] },
              { thing: 'swivelChair', places: [[8.3, 14.9, RIGHT]] },
              {
                thing: 'doormat',
                wide: 1.8,
                places: [
                  [2.6, 13, LEFT],
                  [-3, 18.6, 0],
                ],
              },
              {
                thing: 'standingNotices',
                board: { roofed: false, of: 'iron', frame: 0x8e9499 },
                places: [
                  [3.4, 8.2, 0.6],
                  [-5.9, 22.2, 2.4],
                ],
              },
              { thing: 'paddedBench', places: [[-1.6, 22.9, Math.PI]] },
              { thing: 'dayPack', places: [[-0.6, 22.7, 0.4]] },
              { thing: 'wallScreen', y: 1.6, screen: { shows: 'chart' }, places: [[7.5, 5.55, 0]] },
              // work of the last jury on plinths before the wall of blue panels
              {
                thing: 'plinth',
                places: [
                  [2.4, 6.3, 0],
                  [3.7, 6.2, 0.3],
                ],
              },
              { thing: 'scrollRack', places: [[1.824, 7.4, LEFT]] },
            ],
            walls: [{ near: [5, 5.4], surface: 'panel', colour: BLUE }],
            doors: [
              {
                at: [-3, 17.3],
                glazed: { wide: 6, high: 3, across: 6, frame: STEEL, doors: [0.3, 0.7] },
                wide: 1.8,
                high: 2.3,
                leaves: 2,
                look: { color: STEEL, panes: true },
                name: 'main',
              },
              {
                at: [1.3, 13],
                glazed: { wide: 6, high: 3, across: 6, frame: STEEL },
                wide: 1.8,
                high: 2.3,
                leaves: 2,
                look: { color: STEEL, panes: true },
                name: 'north',
              },
            ],
          },
        },
        { signs: 'FF-1' },
      ),
    },
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          north1: drawing,
          north2: WASHROOM,
          north3: drawing,
          north4: drawing,
          film: { use: 'classroom' },
          cafe: { use: 'seminarRoom', floor: BARE },
          studio1: drawing,
          studio2: drawing,
          studio3: drawing,
          south1: { use: 'photoStudio' },
          south2: drawing,
          south3: office,
          west: drawing,
          east1: office,
          east2: office,
          east3: office,
          hall: {
            ...HALL,
            things: [
              ...HUNG,
              PLANS,
              {
                thing: 'displayScreen',
                places: [
                  [-5, 20.4, Math.PI / 2],
                  [6.4, 12, 0],
                ],
              },
              { thing: 'paddedBench', places: [[1.929, 11.4, Math.PI / 2]] },
            ],
            doors: [{ at: [1.3, 7.2], wide: 1.6, high: 2.3, leaves: 2, look: { color: STEEL, panes: true }, name: 'balcony' }],
          },
        },
        { signs: 'FF-2' },
      ),
    },
    {
      height: 4.1,
      rooms: roomsTold(
        WALLS,
        {
          north1: { use: 'paintingStudio' },
          north2: WASHROOM,
          north3: { use: 'paintingStudio' },
          north4: drawing,
          film: { use: 'computerRoom' },
          cafe: { use: 'seminarRoom', floor: BARE },
          studio1: drawing,
          studio2: { use: 'computerRoom' },
          studio3: drawing,
          south1: seminar,
          south2: { use: 'gallery' },
          south3: office,
          west: drawing,
          east1: office,
          east2: office,
          east3: office,
          hall: {
            ...HALL,
            things: [
              ...HUNG,
              PLANS,
              {
                thing: 'plinth',
                places: [
                  [-4.5, 20.4, 0],
                  [6.4, 12, 0],
                ],
              },
              { thing: 'paddedBench', places: [[1.929, 11.4, Math.PI / 2]] },
            ],
          },
        },
        { signs: 'FF-3' },
      ),
    },
  ],
};

// The loggia is a quarter of a round in the inner corner of the two wings.
const SETTS = { surface: 'setts', colour: 0x6e6a66 },
  PAVED = { surface: 'flags', colour: 0x8f8a82 },
  STEPS = { surface: 'granite', colour: 0x5a5754, rail: { at: [0, 0.5, 1], colour: GREEN } },
  SLAB = { surface: 'render', colour: BEIGE },
  COLUMN = { broad: 0.42, surface: 'paint', colour: 0xded3bd };
const loggia = roundLoggia(
  { at: [1.3, 17.3], from: Math.PI, sweep: Math.PI / 2, house: OUTLINE },
  {
    rings: [
      { outer: 8, y: 0, ...PAVED },
      { inner: 10.4, outer: 11.6, y: -1.09, ...SETTS },
      { inner: 13, outer: 17.8, y: -1.71, ...SETTS },
    ],
    steps: [
      { outer: 19.6, inner: 17.8, y0: -2.5, y1: -1.71, steps: 5, share: [0.08, 0.94], ...STEPS },
      { outer: 13, inner: 11.6, y0: -1.71, y1: -1.09, steps: 4, share: [0.11, 1], ...STEPS },
      { outer: 10.4, inner: 8, y0: -1.09, y1: 0, steps: 7, ...STEPS },
    ],
    balcony: { inner: 8.6, outer: 11.9, y: 4.1, thick: 0.34, ...SLAB, rail: { colour: GREEN, high: 1 } },
    roof: { inner: 8.4, outer: 17.5, under: 11.7, thick: 0.5, ...SLAB, wear: 0.2 },
    columns: [
      { radius: 16.7, shares: [0.12, 0.27, 0.42, 0.58, 0.73, 0.88], foot: -1.71, ...COLUMN },
      { radius: 11.3, shares: [0.16, 0.39, 0.61, 0.84], foot: -1.09, ...COLUMN },
    ],
  },
);

/** What stands outside it: the round loggia with a balcony in its midst and a roof on tall thin columns, its three rings of steps, the steps of the east door. */
export const around = {
  ...loggia,
  porches: [...loggia.porches, ...terrace.porches],
  // zinc down the beige walls from the gutters, none of it under the round roof
  services: { pipes: 13, boxes: 0.05, bare: [[1.3, 11], [-4, 17.3]], seed: 3 }, // prettier-ignore
  // the landing of the east door, which stands free of the lawn
  decks: [
    ...loggia.decks,
    ...terrace.decks,
    {
      outline: [
        [46.6, 19.6],
        [48.2, 19.6],
        [48.2, 22.4],
        [46.6, 22.4],
      ],
      ...{ y: 0, thick: 1.9, surface: 'concrete', colour: 0x9f9a90, rail: { colour: GREEN, high: 1 } },
      open: [
        [46.6, 21],
        [48.2, 21],
      ],
    },
  ],
  flights: [
    ...loggia.flights,
    {
      ...{ from: [52.2, 21], to: [48.2, 21], y0: -1.9, y1: 0, width: 2.6, steps: 12 },
      surface: 'concrete',
      colour: 0x9f9a90,
      rail: { at: [0, 1], colour: GREEN },
    },
  ],
  things: [
    {
      thing: 'wallName',
      text: 'GÜZEL SANATLAR, TASARIM VE MİMARLIK FAKÜLTESİ',
      high: 0.3,
      y: 3.25,
      places: [[-3.4, 17.24, Math.PI]],
      color: BLUE,
    },
    { thing: 'bench', places: [[-11.4, 13.4, 0]], y: -1.71 },
    ...terrace.things,
  ],
};

/** How high the street before its loggia lies, metres over its ground floor. */
export const street = -2.5;

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'loggia', eye: [-24, -0.9, -8], look: [-2, 4.6, 14] },
  { name: 'steps', eye: [-13.4, -0.1, 7], look: [0, 1.8, 16.4] },
  { name: 'east', eye: [66, -0.7, 44], look: [40, 5, 14] },
  { name: 'south', eye: [18, 3.6, 82], look: [-6, 7, 56] },
  { name: 'hall', eye: [-5.6, 1.7, 19], look: [6, 1.6, 17.5] },
  { name: 'balcony', eye: [0.2, 5.7, 7.6], look: [-9, 4.6, 14] },
  { name: 'coffee house', eye: [6.6, 1.6, 20.4], look: [13, 1.2, 14.6] },
  { name: 'terrace', eye: [25.4, 1.8, 30], look: [15, 1.2, 40] },
  { name: 'round roof', eye: [34, 1.4, 48], look: [20, 1.6, 34] },
  { name: 'pottery', eye: [8, -2.4, 4.4], look: [2, -3.2, -8] },
  { name: 'painting studio', eye: [2, 9.9, 4.4], look: [12, 9.1, -8] },
];

/** Its name over its roof and on the maps: `h`, metres over the ground at which it stands. */
export const place = {
  name: 'FF · Güzel Sanatlar, Tasarım ve Mimarlık Fakültesi',
  x: -13.1,
  z: 363.8,
  h: 18,
  desc: 'Art, design and architecture: a round loggia on tall thin columns in the corner of its two wings.',
};

/** What the map and the pictures tell of it. */
export const known = [
  'outline, the two roofs, the doors in the inner corner and the door on the east (map)',
  'the round loggia of tall thin columns with a ring of a balcony; five bent steps of dark andesite, a landing of setts, four more, then six or seven to the door; green rails; black doors of glass in a row 6 m wide',
  'the hall: terrazzo, a porter’s desk of wood, pale green pillars, a red-orange stair, a wall of blue panels; corridors to the east and the south, a coffee house beside it; room numbers from B06 to 318',
  'beige walls, upright pairs of windows, a dark eave under red tiles, blind panels and a tall strip of glass on the south',
];
/** What no source shows and is made up here. */
export const guessed = [
  'the walls between the rooms and what most of them are',
  'the door from the upper hall to the balcony',
  'how many columns, their height, how the roof of the loggia ends',
  'that the coffee house opens on the round roof on the south-east, and what stands under it',
];
/** Who is where at which hours of a working day in term: `{ storey, room, does, hours, people }`, `people` at the fullest; `outside` is what stands around the house. */
export const life = [
  {
    storey: 1,
    room: 'hall',
    does: 'the porter at the desk; they come in by both doors, wait on the bench, look at the pictures',
    hours: [[8, 23]],
    people: 9,
  },
  {
    storey: 1,
    room: 'cafe',
    does: 'one behind the counter, a queue between lectures, long talks in the afternoon',
    hours: [[8.5, 19]],
    people: 18,
  },
  {
    storey: 0,
    room: 'north1',
    does: 'a pottery class: two at the wheels, one glazes, the others at the tables',
    hours: [
      [9.67, 12.5],
      [14, 17.5],
    ],
    people: 11,
  },
  { storey: 0, room: 'studio3', does: 'one alone at the wheel', hours: [[18, 21]], people: 1 },
  {
    storey: 0,
    room: 'studio1',
    does: 'painting at the easels',
    hours: [
      [9.67, 12.5],
      [14, 19],
    ],
    people: 10,
  },
  { storey: 0, room: 'film', does: 'pictures are taken in the dark room before a paper wall', hours: [[13.67, 17.5]], people: 5 },
  {
    storey: 0,
    room: 'north3',
    does: 'wood and metal are worked at the benches',
    hours: [
      [9.67, 12.5],
      [13.67, 18],
    ],
    people: 8,
  },
  {
    storey: 0,
    room: 'east1',
    does: 'a class at the computers',
    hours: [
      [8.67, 12.5],
      [13.67, 20],
    ],
    people: 14,
  },
  {
    storey: 1,
    room: 'film',
    does: 'a lecture on the history of art, with pictures',
    hours: [
      [8.67, 11.5],
      [13.67, 16.5],
    ],
    people: 28,
  },
  { storey: 1, room: 'north1', does: 'an exhibition; they walk along it', hours: [[10, 18]], people: 6 },
  {
    storey: 1,
    room: 'studio1',
    does: 'a drawing class, one goes from table to table',
    hours: [
      [9.67, 12.5],
      [13.67, 17.5],
    ],
    people: 16,
  },
  { storey: 2, room: 'studio2', does: 'drawing far into the night before a jury', hours: [[13.67, 24]], people: 9 },
  {
    storey: 3,
    room: 'north1',
    does: 'large pictures are painted',
    hours: [
      [10, 13],
      [14, 20],
    ],
    people: 7,
  },
  { storey: 2, room: 'hall', does: 'two on the balcony over the steps, talking', hours: [[10, 18]], people: 3 },
  {
    storey: 1,
    room: 'outside',
    does: 'they sit in rows on the bent steps, eat, talk, one plays a guitar',
    hours: [[11.5, 18.5]],
    people: 20,
  },
];
