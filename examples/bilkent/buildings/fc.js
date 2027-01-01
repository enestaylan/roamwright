/**
 * Art, design and architecture, FC (OpenStreetMap way 1317148001; map data © OpenStreetMap contributors, ODbL), in the frame the four houses round the column court
 * share. Known: outline, the wall of dark glass 7 m wide with its door, the coffee house on the ground floor, a stair of grey granite with a wooden rail, a lilac
 * pillar, a board of the floors, the teaching directory. Room positions and capacities are inferred.
 *
 * @module
 */
import { assignment, CLEARED, DISPLAY, DRAWING, paintingStudio } from '../data/drawing-studios.js';
import { bandedPaving } from 'roamwright/geometry/ground/banded-paving.js';
import { roomsTold } from 'roamwright/geometry/premises/rooms-told.js';
import { GLAZED_STUDIOS, PAIRED_DESKS } from '../dress.js';

const CREAM = 0xe5e2d4,
  DARK = 0x232323,
  LILAC = 0xb9a3cf;

const STONE = { surface: 'granite', colour: 0x7f7c78, wear: 0.1 },
  LINO = { surface: 'paint', colour: 0x8d8a82, wear: 0.4 },
  GLASS = { color: DARK, panes: true };

const STAIR = {
  area: [22, -40.8, 25.8, -34.6],
  up: '+z',
  turns: 1,
  wide: 1.7,
  surface: 'granite',
  colour: 0x77777a,
  rail: { colour: DARK, hand: 0x8a5c36 },
};

// The four floors share the partitions. Only the rooms in the teaching directory carry numbers.
const NORTH_DOOR = [{ to: 'corridorNorth', along: 0.25, wide: 1.1 }];
const WEST_DOOR = [{ to: 'spine', along: 0.25, wide: 1.1 }];
const WALLS = {
  cut: 'z',
  at: [-51.4, -48.6, -21.5],
  parts: [
    {
      cut: 'x',
      at: [24.9, 38.4],
      parts: ['north1', 'north2', 'north3'].map(name => ({ name, doors: NORTH_DOOR })),
    },
    { name: 'corridorNorth', use: 'studyCorridor', sides: { spine: 'open' }, floor: STONE },
    {
      cut: 'x',
      at: [18.2, 21.2],
      parts: [
        {
          cut: 'z',
          at: [-39.6, -30.6],
          parts: ['west1', 'west2', 'west3'].map(name => ({ name, doors: WEST_DOOR })),
        },
        { name: 'spine', use: 'studyCorridor', sides: { hall: 'open' }, floor: STONE },
        {
          cut: 'z',
          at: [-41.8, -32],
          parts: [
            {
              cut: 'x',
              at: [37],
              parts: ['south1', 'south2'].map(name => ({ name, doors: NORTH_DOOR })),
            },
            { name: 'stairs', sides: { spine: 'open' }, floor: STONE },
            { name: 'large', doors: [{ to: 'spine', along: 0.25, wide: 1.8, leaves: 2 }] },
          ],
        },
      ],
    },
    {
      cut: 'x',
      at: [22.1],
      parts: [
        { name: 'hall', floor: STONE },
        { name: 'court', doors: [{ to: 'hall', along: 0.25, wide: 1.6, leaves: 2 }] },
      ],
    },
  ],
};
const STOREY = { height: 3.7, stairs: [STAIR] };

// Paired desks in the flat classrooms, with the board on the partition away from the windows.
const EAST = { ...PAIRED_DESKS, towards: '+x' },
  WEST = { ...PAIRED_DESKS, towards: '-x' };
const office = { use: 'office' },
  seminar = { use: 'seminarRoom' },
  WASHROOM = {
    use: 'washroom',
    floor: { surface: 'tile', colour: 0xa9aaa6 },
    wall: { surface: 'tile', colour: 0xe4e4e0, dado: null, skirting: null },
  },
  ROOMS = { west1: office, west2: office, west3: WASHROOM };
const COLUMNS = { columns: { at: [[14.6, -18.4]], wide: 0.5, round: true, surface: 'paint', colour: LILAC } },
  // what hangs in the hall of every storey, over a bench: work of the year, a board, the clock
  HUNG = [
    {
      thing: 'framedPicture',
      shows: 'poster',
      wide: 1.1,
      high: 1.6,
      broad: 0,
      mount: 0,
      y: 1.05,
      places: [
        [12.6, -21.38, 0],
        [16.1, -21.38, 0],
      ],
    },
    { thing: 'noticeBoard', y: 0.9, places: [[14.4, -21.36, 0]] },
    { thing: 'paddedBench', places: [[12.04, -16.56, Math.PI / 2]] },
    { thing: 'wallClock', wide: 0.4, y: 2.5, places: [[14.4, -21.38, 0]] },
    { thing: 'extinguisher', y: 0.45, places: [[17.7, -21.38, 0]] },
  ];

/** The house as a plan. */
export default {
  name: 'Güzel Sanatlar, Tasarım ve Mimarlık Fakültesi (FC)',
  at: [0, 280],
  y: 12.7,
  turn: -0.0349,
  outline: [
    [30.2, -59.5],
    [35.5, -59.5],
    [35.5, -57],
    [41.3, -57],
    [41.3, -59.5],
    [46.7, -59.5],
    [46.7, -57],
    [50.3, -57],
    [50.3, -49.2],
    [53.2, -49.2],
    [53.2, -42],
    [30.3, -42],
    [30.3, -37.7],
    [28, -35.3],
    [28, -32],
    [38.8, -32],
    [38.8, -20.4],
    [36.6, -20.4],
    [36.6, -17.1],
    [34.5, -17.1],
    [34.5, -10.3],
    [22.1, -10.3],
    [22.1, -14.7],
    [11.4, -14.7],
    [11.4, -57],
    [19.6, -57],
    [19.6, -59.5],
    [24.9, -59.5],
    [24.9, -57],
    [30.2, -57],
  ],
  style: {
    ...GLAZED_STUDIOS,
    things: { artSeed: 3 },
    floor: LINO,
    wall: {
      surface: 'paint',
      colour: 0xe9e6dc,
      wear: 0.25,
      dado: { high: 1.05, colour: 0xc6b9cf, wear: 0.25, line: { colour: 0x7d6f8c } },
      skirting: { colour: 0x3f3a3a },
      casing: { colour: 0x6b4a33 },
    },
    ceiling: { surface: 'panel', colour: 0xebeae6 },
    door: { color: 0x6b4a33 },
    rail: { high: 1, colour: DARK, hand: 0x8a5c36 },
  },
  front: {
    wall: { surface: 'render', colour: CREAM, wear: 0.08 },
    windows: { every: 2.9, width: 0.85, group: 2, gap: 0.2, sill: 0.7, head: 2.9, panes: [1, 2], frame: DARK },
    base: { high: 0.6, out: 0.05, surface: 'stone', colour: 0xb3a68f },
    crown: { high: 0.5, out: 0.8, surface: 'wood', colour: 0x6b5138, kind: 'eave' },
  },
  roof: { kind: 'pitched', parts: 'wings', slope: 0.28, eave: 0.7, surface: 'pantiles', colour: 0xa4553c, gutter: true },
  fronts: [
    [38.8, -26],
    [36.6, -18.7],
    [34.5, -13.7],
  ].map(near => ({ near, windows: null })), // against FB
  storeys: [
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          ...ROOMS,
          west1: { ...EAST, towards: '+z' },
          north1: EAST,
          north2: { use: 'computerRoom' },
          north3: WEST,
          south1: EAST,
          south2: WEST,
          large: { use: 'cafe', floor: { surface: 'wood', colour: 0x6f4d33 }, sides: { spine: 'glass' } },
          court: { use: 'gallery', floor: { surface: 'wood', colour: 0xa98a62 }, sides: { hall: 'glass' } },
          stairs: { doors: [{ at: [30.3, -39.7], wide: 1.1, leaves: 1, barred: true, name: 'escape' }] },
          hall: {
            ...COLUMNS,
            doors: [
              {
                at: [18, -14.7],
                glazed: { wide: 6.6, high: 3.1, across: 5, up: [2.3, 0.8], frame: DARK },
                wide: 1.8,
                high: 2.3,
                leaves: 2,
                look: GLASS,
                name: 'main',
              },
            ],
            things: [
              ...HUNG,
              { thing: 'doormat', wide: 1.8, places: [[18, -15.6, Math.PI]] },
              { thing: 'standingNotices', board: { roofed: false, of: 'iron', frame: 0x8e9499 }, places: [[20.8, -16.2, -0.6]] },
              { thing: 'sortingBins', places: [[12.1, -19, Math.PI / 2]] },
              { thing: 'plinth', places: [[15.6, -20.6, 0]] },
              { thing: 'pottedPlant', wide: 0.5, places: [[12.2, -15.7, 0]] },
            ],
          },
        },
        { signs: { west1: 'FC-Z11', north1: 'FC-Z13', north2: 'FC-Z23A', north3: 'FC-Z23B', south2: 'FC-Z23C', south1: 'FC-Z23D' } },
      ),
    },
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          ...ROOMS,
          north1: assignment(DRAWING, 'section'),
          north2: assignment(DRAWING, 'mass'),
          north3: { use: 'modelShop' },
          south1: seminar,
          south2: seminar,
          large: assignment(DISPLAY, 'site'),
          court: assignment(CLEARED, 'layout'),
          hall: { ...COLUMNS, things: HUNG },
        },
        { signs: { south1: 'FC-109', north1: 'FC-111', north2: 'FC-113', large: 'FC-117', north3: 'FC-120', court: 'FC-123' } },
      ),
    },
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          ...ROOMS,
          north1: assignment(DRAWING, 'landscape'),
          north2: assignment(DRAWING, 'line'),
          north3: { use: 'photoStudio' },
          south1: EAST,
          south2: { use: 'computerRoom' },
          large: assignment(DRAWING, 'section'),
          court: assignment(DRAWING, 'mass'),
          hall: { ...COLUMNS, things: HUNG },
        },
        { signs: { south1: 'FC-209', large: 'FC-217', north3: 'FC-220', court: 'FC-223' } },
      ),
    },
    {
      height: 3.7,
      rooms: roomsTold(
        WALLS,
        {
          ...ROOMS,
          north1: paintingStudio('sketch', 'charcoal'),
          north2: paintingStudio('land', 'linen'),
          north3: assignment(DRAWING, 'colour'),
          south1: office,
          south2: office,
          large: { use: 'gallery' },
          court: assignment(DRAWING, 'site'),
          hall: { ...COLUMNS, things: HUNG },
        },
        { signs: {} },
      ),
    },
  ],
};

// The column court before it, between its door, that of FD and the steps of FB: white slabs in squares between bands of brown setts, and eight columns that carry nothing.
const COURT = -0.5,
  court = bandedPaving({
    ...{ at: [2, -9.8], bays: [4, 2], bay: [6.2, 5.2], band: 0.55, y: COURT },
    ...{ slab: { surface: 'flags', colour: 0xdad7ce }, strip: { surface: 'setts', colour: 0x6f5644 } },
  });

// The escape door in the east return opens over the path. Its landing and descent are inferred from the sill and the path level.
const EAST_WALK = -1.55,
  ESCAPE = { surface: 'concrete', colour: 0xb7b2a6 };

/** What stands outside it: the column court; a flat roof faced with boards over the door in the corner, four low steps on two sides of the landing, a ramp. */
export const around = {
  services: { pipes: 14, boxes: 0.04, networks: false, seed: 14 },
  aprons: [
    ...court.aprons,
    {
      outline: [
        [30.3, -41],
        [35.1, -41],
        [35.1, -38.2],
        [30.3, -37.7],
      ],
      y: EAST_WALK,
      surface: 'grass',
      colour: 0x647447,
    },
    {
      outline: [
        [35.1, -40.5],
        [37.2, -40.5],
        [37.2, -37.4],
        [36.6, -36.8],
        [35.1, -36.8],
      ],
      y: EAST_WALK,
      surface: 'flags',
      colour: 0xaaa498,
    },
    {
      outline: [
        [13.6, -14.7],
        [22.1, -14.7],
        [22.1, -11.2],
        [13.6, -11.2],
      ],
      y: 0,
      surface: 'stone',
      colour: 0xc9c2b4,
    },
  ],
  decks: [
    {
      ...ESCAPE,
      outline: [
        [30.3, -40.5],
        [31.9, -40.5],
        [31.9, -38.5],
        [30.3, -38.5],
      ],
      y: 0,
      thick: 1.85,
      rail: { colour: DARK, hand: DARK },
      open: [
        [30.3, -39.7],
        [31.9, -39.5],
      ],
    },
  ],
  flights: [
    {
      ...ESCAPE,
      from: [35.1, -39.5],
      to: [31.9, -39.5],
      y0: EAST_WALK,
      y1: 0,
      width: 2,
      steps: 10,
      cheeks: { ...ESCAPE, width: 0.14, rise: 0.09 },
      rail: { at: [0, 1], bars: 2, colour: DARK },
    },
    {
      from: [16.9, -9.8],
      to: [16.9, -11.2],
      y0: -0.5,
      y1: 0,
      width: 6.6,
      steps: 4,
      surface: 'stone',
      colour: 0xc9c2b4,
      rail: { at: [1], colour: DARK },
    },
    {
      from: [12.2, -12.95],
      to: [13.6, -12.95],
      y0: -0.5,
      y1: 0,
      width: 3.5,
      steps: 4,
      surface: 'stone',
      colour: 0xc9c2b4,
      rail: { at: [1], colour: DARK },
    },
  ],
  ramps: [{ from: [21.2, -5.2], to: [21.2, -11.2], y0: COURT, y1: 0, width: 1.6, rail: { colour: DARK }, surface: 'concrete' }],
  things: [
    {
      thing: 'column',
      y: COURT,
      places: court.middles,
      column: { high: 5.6, wide: 0.72, base: 0.14, capital: 0.16, flutes: 0, stone: 0xcfa793 },
    },
    {
      thing: 'doorCanopy',
      wide: 8.6,
      deep: 3.9,
      high: 3.2,
      thick: 0.45,
      of: 'wood',
      color: 0x9c6f48,
      soffit: 'slats',
      posts: 0,
      lamps: 4,
      places: [[17.8, -14.7, 0]],
    },
    { thing: 'wallName', text: 'FC', high: 0.62, y: 3.66, places: [[14.6, -10.95, 0]], color: DARK },
  ],
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'column court', eye: [6, 1.5, 4], look: [20, 5, -20] },
  { name: 'door', eye: [14.6, 1.3, -4.5], look: [18, 1.8, -14.7] },
  { name: 'back', eye: [-6, 1.7, -70], look: [24, 6, -45] },
  { name: 'hall', eye: [20.6, 1.7, -15.8], look: [16, 1.5, -21] },
  { name: 'coffee house', eye: [22.4, 1.6, -22.6], look: [36, 1, -30.5] },
  { name: 'gallery', eye: [23.2, 1.6, -20.6], look: [36, 1.4, -12] },
  { name: 'drawing studio', eye: [13, 5.4, -52.4], look: [23, 4.6, -57] },
];

/** Its name over its roof and on the maps: `h`, metres over the ground at which it stands. */
export const place = {
  name: 'FC · Güzel Sanatlar, Tasarım ve Mimarlık Fakültesi',
  x: 28.1,
  z: 249.0,
  h: 18,
  desc: 'Design studios over a coffee house; its door opens on the column court.',
};

/** What the map and the pictures tell of it. */
export const known = [
  'outline (map)',
  'the wall of dark glass 7 m wide with its double door, under a flat roof faced with boards, with the letters FC; four low steps on two sides, a ramp',
  'a stair of grey granite with a wooden rail, a lilac pillar, a board of the floors, a coffee house on the ground floor, sixteen teaching room numbers from Z11 to 223',
];
/** What no source shows and is made up here. */
export const guessed = [
  'internal partitions, seats and room positions, the uses of Z23A, 109, 120, 220 and unlisted rooms',
  'the windows of the north and east sides',
  'the way the landing lies in the corner',
];
