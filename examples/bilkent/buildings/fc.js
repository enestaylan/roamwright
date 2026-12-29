/**
 * Art, design and architecture, FC (OpenStreetMap way 1317148001; map data © OpenStreetMap contributors, ODbL), in the frame the four houses round the column court
 * share. Known: outline, the wall of dark glass 7 m wide with its door, the coffee house on the ground floor, a stair of grey granite with a wooden rail, a lilac
 * pillar, a board of the floors, numbers from Z11 to 220. Guessed: the walls within.
 *
 * @module
 */
import { bandedPaving } from 'roamwright/geometry/ground/banded-paving.js';
import { roomsTold } from 'roamwright/geometry/premises/rooms-told.js';
import { STUDIOS } from '../dress.js';

const CREAM = 0xe4dab9,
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

// The walls of a storey, alike in all four; `sign` is a door's number.
const WALLS = {
  cut: 'z',
  at: [-51.4, -48.6, -21.5],
  parts: [
    {
      cut: 'x',
      at: [24.9, 38.4],
      parts: [11, 12, 13].map((sign, i) => ({ name: `north${i + 1}`, doors: [{ to: 'corridorNorth', along: 0.25, wide: 1.1, sign }] })),
    },
    { name: 'corridorNorth', use: 'studyCorridor', sides: { spine: 'open' }, floor: STONE },
    {
      cut: 'x',
      at: [18.2, 21.2],
      parts: [
        {
          cut: 'z',
          at: [-39.6, -30.6],
          parts: [14, 15, 16].map((sign, i) => ({ name: `west${i + 1}`, doors: [{ to: 'spine', along: 0.25, wide: 1.1, sign }] })),
        },
        { name: 'spine', use: 'studyCorridor', sides: { hall: 'open' }, floor: STONE },
        {
          cut: 'z',
          at: [-41.8, -32],
          parts: [
            {
              cut: 'x',
              at: [37],
              parts: [17, 18].map((sign, i) => ({ name: `south${i + 1}`, doors: [{ to: 'corridorNorth', along: 0.25, wide: 1.1, sign }] })),
            },
            { name: 'stairs', sides: { spine: 'open' }, floor: STONE },
            { name: 'large', doors: [{ to: 'spine', along: 0.25, wide: 1.8, leaves: 2, sign: 19 }] },
          ],
        },
      ],
    },
    {
      cut: 'x',
      at: [22.1],
      parts: [
        { name: 'hall', floor: STONE },
        { name: 'court', doors: [{ to: 'hall', along: 0.25, wide: 1.6, leaves: 2, sign: 20 }] },
      ],
    },
  ],
};
const STOREY = { height: 3.7, stairs: [STAIR] };

const drawing = { use: 'drawingStudio' },
  office = { use: 'office' },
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
    ...STUDIOS,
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
    wall: { surface: 'render', colour: CREAM, wear: 0.25 },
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
          north1: { use: 'modelShop' },
          north2: { use: 'computerRoom' },
          north3: { use: 'computerRoom' },
          south1: seminar,
          south2: seminar,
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
        { signs: 'FC-Z' },
      ),
    },
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          ...ROOMS,
          north1: drawing,
          north2: drawing,
          north3: { use: 'modelShop' },
          south1: seminar,
          south2: seminar,
          large: drawing,
          court: drawing,
          hall: { ...COLUMNS, things: HUNG },
        },
        { signs: 'FC-1' },
      ),
    },
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          ...ROOMS,
          north1: drawing,
          north2: drawing,
          north3: { use: 'photoStudio' },
          south1: seminar,
          south2: { use: 'computerRoom' },
          large: drawing,
          court: drawing,
          hall: { ...COLUMNS, things: HUNG },
        },
        { signs: 'FC-2' },
      ),
    },
    {
      height: 3.7,
      rooms: roomsTold(
        WALLS,
        {
          ...ROOMS,
          north1: { use: 'paintingStudio' },
          north2: { use: 'paintingStudio' },
          north3: drawing,
          south1: office,
          south2: office,
          large: { use: 'gallery' },
          court: drawing,
          hall: { ...COLUMNS, things: HUNG },
        },
        { signs: 'FC-3' },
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

/** What stands outside it: the column court; a flat roof faced with boards over the door in the corner, four low steps on two sides of the landing, a ramp. */
export const around = {
  services: { pipes: 14, boxes: 0.04, seed: 14 },
  aprons: [
    ...court.aprons,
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
  flights: [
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
  'a stair of grey granite with a wooden rail, a lilac pillar, a board of the floors, a coffee house on the ground floor, room numbers from Z11 to 220',
];
/** What no source shows and is made up here. */
export const guessed = [
  'the walls within and what most rooms are',
  'the windows of the north and east sides',
  'the way the landing lies in the corner',
];
/** Who is where at which hours of a working day in term: `{ storey, room, does, hours, people }`, `people` at the fullest; `outside` is what stands around the house. */
export const life = [
  {
    storey: 0,
    room: 'large',
    does: 'the coffee house: one or two behind the counter, a queue between lectures, most tables taken in the afternoon',
    hours: [[8, 21]],
    people: 26,
  },
  {
    storey: 0,
    room: 'hall',
    does: 'they come and go by the glass door, look at the board of the floors, wait on the bench',
    hours: [[8.3, 22]],
    people: 6,
  },
  {
    storey: 0,
    room: 'north1',
    does: 'models are cut and glued at the benches',
    hours: [
      [9.67, 12.5],
      [13.67, 19],
    ],
    people: 9,
  },
  {
    storey: 0,
    room: 'north2',
    does: 'a class at the computers',
    hours: [
      [8.67, 12.5],
      [13.67, 17.5],
    ],
    people: 14,
  },
  { storey: 0, room: 'court', does: 'two or three walk along the pictures of an exhibition', hours: [[10, 18]], people: 4 },
  {
    storey: 1,
    room: 'large',
    does: 'a design class: each at a drawing table, one goes from table to table',
    hours: [
      [9.67, 12.5],
      [13.67, 17.5],
    ],
    people: 18,
  },
  { storey: 1, room: 'north1', does: 'drawing far into the night before a jury', hours: [[13.67, 24]], people: 7 },
  { storey: 2, room: 'north3', does: 'one is photographed, two hold lamps', hours: [[14, 17]], people: 4 },
  {
    storey: 3,
    room: 'north1',
    does: 'painting at the easels',
    hours: [
      [9.67, 12.5],
      [14, 18],
    ],
    people: 8,
  },
  {
    storey: 0,
    room: 'south1',
    does: 'a seminar round the table',
    hours: [
      [9.67, 11.5],
      [13.67, 16.5],
    ],
    people: 9,
  },
];
