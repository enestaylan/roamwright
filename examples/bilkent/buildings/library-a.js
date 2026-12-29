/**
 * Library A. The drum faces the lower road. In the cutaways the entrance, study halls and bridge share a centre line.
 * The lowest service floor and the partitioning of rooms outside the tour are inferred.
 * @module
 */
import { roundPoint } from 'roamwright/geometry/premises/round-loggia.js';
import { forUse } from '../house-uses.js';
import { crossing, libraryA, libraryPlan, passage, reading } from '../library.js';

const { name, y, cellars, colour, storeys } = libraryA,
  OAK = 0x3f2a1c,
  STONE = 0xb2afa6,
  TOWER = 0xa4a292,
  WHITE = 0xcfcbb6,
  EAST = Math.PI / 2;
const ANGLE = Math.acos(13.5 / 32.6),
  DRUM = { at: [-7, 1.9], from: Math.PI + ANGLE, sweep: -2 * ANGLE };
const curve = Array.from({ length: 49 }, (_, i) => roundPoint(DRUM, 32.6, i / 48));
const drumWall = {
  margin: 0.06,
  windows: { band: true, every: 1.5, sill: 0.94, head: 2.48, sunk: 0.28, panes: [2, 1], frame: OAK, bar: 0.055 },
  bands: { low: -0.7, high: 0.77, out: 0.37, surface: 'render', colour },
};
const outline = [
  [-1.8, -1.25],
  [-4, -4.6],
  [-4, -28],
  ...Array.from({ length: 16 }, (_, i) => roundPoint({ at: [-7, -28], sweep: -Math.PI }, 3, (i + 1) / 16)),
  [-10, -32.6],
  [-20.5, -32.6],
  ...curve,
  [-20.5, 36.6],
  [-10, 36.6],
  [-10, 32],
  ...Array.from({ length: 16 }, (_, i) => roundPoint({ at: [-7, 32], from: Math.PI, sweep: -Math.PI }, 3, (i + 1) / 16)),
  [-4, 10.5],
  [-1.8, 5.45],
];
const ENTRY = {
  at: crossing.from,
  wide: 1.8,
  high: 2.35,
  leaves: 2,
  name: 'main',
  look: { color: OAK, of: 'wood', panes: [2, 4], handle: 'pull' },
  glazed: { wide: 6.2, high: 2.9, across: 11, up: 5, frame: OAK, bar: 0.065 },
};
const STAIRS = [
  { area: [-18.5, -6.25, -15, -0.4], up: '-z', turns: 1, surface: 'granite', colour: 0x948a80 },
  { area: [-8.8, -28, -5.2, -22.4], up: '-z', turns: 1, surface: 'concrete', colour: WHITE },
  { area: [-8.8, 26, -5.2, 31.8], up: '+z', turns: 1, surface: 'concrete', colour: WHITE },
];
const ENTRANCE = [
  { thing: 'armGate', closed: 'none', shown: 0x308bea, places: [0.1, 1.36, 2.84, 4.1].map(z => [-5.1, z, EAST]) },
  { thing: 'receptionDesk', wide: 2.2, high: 0.86, places: [[-5.3, -2.4, EAST]] },
  { thing: 'swivelChair', places: [[-6.3, -2.4, EAST]] },
  { thing: 'receptionDesk', wide: 4.2, high: 0.86, places: [[-11, 7.6, Math.PI]] },
  { thing: 'receptionDesk', wide: 1.7, high: 0.86, places: [[-8.5, 8.05, EAST]] },
  {
    thing: 'swivelChair',
    places: [
      [-10, 8.65, Math.PI],
      [-11.8, 8.65, Math.PI],
    ],
  },
  { thing: 'bookCart', places: [[-14.4, 8.8, EAST]] },
  {
    thing: 'pottedPlant',
    places: [
      [-3.7, -3.4],
      [-3.2, 6.1],
    ],
  },
];
const north = [
  ['bindery', 'store', 'plant'],
  ['archive', 'store', 'office'],
  ['orientation', 'seminarRoom', 'office'],
  ['librarian', 'office', 'office'],
  ['silent', 'readingRoom', 'office'],
];
const south = [
  ['stores', 'store', 'store'],
  ['collection', 'readingRoom', 'office'],
  ['coffee', 'cafe', 'office'],
  ['periodicals', 'readingRoom', 'office'],
  ['journals', 'readingRoom', 'office'],
];

// Both end stairs come up beside a passage running back to the landing.
const wing = (end, [room, use, other], ground) => {
  const way = end + 'Passage',
    tower = end + 'Stair',
    front = end + 'Room',
    coffee = room === 'coffee',
    first = { name: room, ...forUse(use), doors: [way] },
    second = { name: front, ...forUse(other), doors: [way] };
  return {
    cut: 'x',
    at: [-13.3, -10],
    parts: [
      { cut: 'z', at: [end === 'north' ? -19 : 23], parts: end === 'north' ? [second, first] : [first, second] },
      {
        name: way,
        sides: { landing: 'open' },
        things: [{ thing: 'wallClock', y: 2.2, places: [[-11.7, end === 'north' ? -32.22 : 36.22, end === 'north' ? 0 : Math.PI]] }],
      },
      {
        cut: 'z',
        at: [end === 'north' ? -20 : 23],
        parts:
          end === 'north'
            ? [
                { name: tower, sides: { [way]: 'open' } },
                {
                  cut: 'z',
                  at: [-13],
                  parts: [
                    { name: 'wc', ...forUse('washroom'), doors: [way] },
                    { name: 'northOffice', use: ground ? 'computerRoom' : 'office', doors: [way] },
                  ],
                },
              ]
            : [
                {
                  name: 'southDesk',
                  use: coffee ? 'cafe' : 'studyCorridor',
                  doors: [way, ...(coffee ? [{ at: [-4, 13], name: 'cafe', wide: 1.55, leaves: 2, look: passage.look }] : [])],
                },
                { name: tower, sides: { [way]: 'open' } },
              ],
      },
    ],
  };
};

const landing = i => ({
  name: 'landing',
  wall: { surface: 'stone', colour: 0xafa48f, wear: 0.15 },
  lamps: { every: 2.8 },
  doors: i === 2 ? [ENTRY] : i === 3 ? [{ at: crossing.from, ...passage }] : [],
  columns: {
    at: [
      [-8.6, -0.8],
      [-8.6, 5.1],
    ],
    round: true,
    wide: 0.9,
    surface: 'stone',
    colour: 0xc5b895,
  },
  things:
    i === 2
      ? ENTRANCE
      : [
          { thing: 'paddedBench', places: [[-8.8, 9.85, Math.PI]] },
          { thing: 'journalRack', places: [[-5, 8.4, -EAST]] },
          { thing: 'pottedPlant', places: [[-14.7, 9]] },
          ...(i === 3
            ? [
                {
                  thing: 'roomSign',
                  plate: { from: 0, wide: 1, high: 0.25, band: 0.5, color: OAK, second: OAK },
                  name: { text: 'B Blok Geçişi', high: 0.065, color: WHITE },
                  under: { text: 'To Block B', high: 0.06, color: WHITE },
                  y: 2.55,
                  places: [[-2.1, 2.1, -EAST]],
                },
              ]
            : []),
        ],
});

const halls = ['repositories', 'gallery', 'reference', 'studyHall', 'stacks'];
const drum = i => ({
  cut: 'z',
  at: [-7, 10.8],
  parts: [
    reading('northStacks', north[i][0]),
    i === 1
      ? { name: 'gallery', use: 'gallery', doors: [{ to: 'landing', wide: 1.7, leaves: 2, along: 0.48 }] }
      : reading(halls[i], 'landing', {
          columns: {
            at: [
              [-27, -3.5],
              [-27, 7.8],
              [-34, -3.5],
              [-34, 7.8],
            ],
            wide: 0.55,
            surface: 'paint',
            colour: WHITE,
          },
        }),
    reading('southStacks', south[i][0]),
  ],
});

/** The arc has a band across each bay. The blind half-round ends carry the two back stairs. */
export default {
  ...libraryPlan,
  name,
  y,
  cellars,
  outline,
  front: {
    wall: { surface: 'render', colour, wear: 0.23 },
    windows: null,
    crown: { kind: 'parapet', high: 1.35, colour, surface: 'render' },
  },
  fronts: [
    ...curve.slice(1).flatMap(([x, z], i) => {
      const near = [(x + curve[i][0]) / 2, (z + curve[i][1]) / 2];
      return [
        { near, ...drumWall },
        { near, storeys: [1], windows: drumWall.windows },
      ];
    }),
    ...outline.filter(([x, z]) => x >= -10 && (z < -28 || z > 32)).map(near => ({ near, wall: { colour: TOWER } })),
    ...[
      [-4, -14],
      [-4, 18],
      [-15, -32.6],
      [-15, 36.6],
    ].map(near => ({ near, windows: { every: 2.6, width: 1.5, panes: [2, 2], frame: OAK } })),
    { near: crossing.from, wall: { surface: 'stone', colour: STONE } },
  ],
  lifts: [{ area: [-7, -6.6, -4.6, -4.25], door: '+z', wide: 1.1, look: { case: { of: 'wood', color: OAK } } }],
  storeys: storeys.map((height, i) => ({
    height,
    stairs: i < storeys.length - 1 ? STAIRS : [],
    rooms: {
      cut: 'x',
      at: [-20.5],
      parts: [
        drum(i),
        { cut: 'z', at: [-7, 10.8], parts: [wing('north', north[i], i === 2), landing(i), wing('south', south[i], i === 2)] },
      ],
    },
  })),
};

/** The bridge stands on the level of the first landing. The ground passage continues under it. */
export const around = {
  bridges: [crossing],
  aprons: [
    {
      outline: [
        [-1.8, -1.25],
        [-1.8, 5.45],
        [-4, 10.5],
        [-4, 15.5],
        [1.1, 15.5],
        [1.1, 10.8],
        [3.65, 10.8],
        [3.65, -6],
        [-4, -6],
        [-4, -4.6],
      ],
      y: 0,
      surface: 'setts',
      colour: 0x898684,
    },
  ],
  things: [
    { thing: 'wallName', letters: { text: 'KÜTÜPHANE', high: 0.29, color: OAK }, y: crossing.y - 0.33, places: [[0.93, 3.675]] },
    {
      thing: 'paddedBench',
      places: [
        [3.04, -2.3, -EAST],
        [3.04, 6.8, -EAST],
      ],
    },
  ],
};

/** Views from the passage, the entry and an upper hall. */
export const views = [
  { name: 'front', eye: [1.3, 1.7, 14], look: [-1.8, 2.7, 2.1] },
  { name: 'hall', eye: [-7, 1.65, 2.1], look: [-1, 1.45, 2.1] },
  { name: 'bridge', eye: [-3.7, 6.15, 2.1], look: [4, 6, 2.1] },
  { name: 'stacks', eye: [-21.7, 9.75, 2], look: [-37, 9.4, 2] },
];
