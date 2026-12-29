/**
 * Art, design and architecture, FA (OpenStreetMap way 1317148000; map data © OpenStreetMap contributors, ODbL), in the frame the four houses round the column court
 * share. Known: outline (a horseshoe open to the east), the row of glass doors 7 m wide on the west at the head of 5 pale steps, two doors for escape to the yard,
 * numbers from 118 to 320. Guessed: the walls within.
 *
 * @module
 */
import { roomsTold } from 'roamwright/geometry/premises/rooms-told.js';
import { underStairs } from 'roamwright/geometry/premises/art-school-dressing.js';
import { STUDIOS } from '../dress.js';

const CREAM = 0xdccfa6,
  DARK = 0x2a2a2c,
  GREEN = 0x3f6b4a;

const SLABS = { surface: 'stone', colour: 0xb8b2a6, wear: 0.15 },
  LINO = { surface: 'paint', colour: 0x86796a, wear: 0.4 };

const STAIRS = [
  { area: [59.4, 28.8, 65.2, 32.4], up: '-x', turns: 1, wide: 1.7, surface: 'stone', colour: 0xaaa498, rail: { colour: GREEN } },
  { area: [92.6, 5, 96.8, 8.4], up: '+x', turns: 1, wide: 1.5, surface: 'stone', colour: 0xaaa498, rail: { colour: GREEN } },
];

// The walls of a storey, alike in all four; `sign` is a door's number.
const door = (to, sign, more = {}) => [{ to, along: 0.25, wide: 1.1, sign, ...more }];
const WALLS = {
  cut: 'x',
  at: [66, 69],
  parts: [
    {
      cut: 'z',
      at: [18.4, 33.2],
      parts: [
        { name: 'northWest', doors: door('spine', 1, { along: 0.55, wide: 1.6, leaves: 2 }) },
        { name: 'hall', sides: { spine: 'open' }, floor: SLABS },
        { name: 'southWest', doors: door('spine', 2, { wide: 1.6, leaves: 2 }) },
      ],
    },
    { name: 'spine', use: 'studyCorridor', floor: SLABS },
    {
      cut: 'z',
      at: [1.4, 4.2, 9.7, 30.5, 35.4, 38.2],
      parts: [
        {
          cut: 'x',
          at: [80.6],
          parts: [
            { name: 'north1', doors: door('corridorNorth', 11) },
            { name: 'north2', doors: door('corridorNorth', 12) },
          ],
        },
        { name: 'corridorNorth', use: 'studyCorridor', sides: { spine: 'open' }, floor: SLABS },
        {
          cut: 'x',
          at: [77, 85, 91],
          parts: [
            ...[13, 14, 15].map((sign, i) => ({ name: `inner${i + 1}`, doors: door('corridorNorth', sign) })),
            { name: 'eastStairs', sides: { corridorNorth: 'open' }, floor: SLABS },
          ],
        },
        {
          cut: 'z',
          at: [20.2],
          parts: [18, 20].map((sign, i) => ({ name: `middle${i + 1}`, doors: door('spine', sign, { wide: 1.8, leaves: 2 }) })),
        },
        { cut: 'x', at: [77, 85], parts: [23, 24, 25].map((sign, i) => ({ name: `inner${i + 4}`, doors: door('corridorSouth', sign) })) },
        { name: 'corridorSouth', use: 'studyCorridor', sides: { spine: 'open' }, floor: SLABS },
        {
          cut: 'x',
          at: [77, 86],
          parts: [
            { name: 'south1', doors: door('corridorSouth', 26) },
            { name: 'south2', doors: door('corridorSouth', 27) },
            { name: 'south3', doors: [{ to: 'corridorSouth', at: [91.4, 38.2], wide: 1.1, sign: 28 }] },
          ],
        },
      ],
    },
  ],
};
const STOREY = { height: 3.7, stairs: STAIRS };

const drawing = { use: 'drawingStudio' },
  painting = { use: 'paintingStudio' },
  office = { use: 'office' },
  seminar = { use: 'seminarRoom' },
  WASHROOM = {
    use: 'washroom',
    floor: { surface: 'tile', colour: 0xa9aaa6 },
    wall: { surface: 'tile', colour: 0xe4e4e0, dado: null, skirting: null },
  },
  OFFICES = { inner1: WASHROOM, inner2: office, inner3: office, inner4: office, inner5: office, inner6: office };

/** The house as a plan. */
export default {
  name: 'Güzel Sanatlar, Tasarım ve Mimarlık Fakültesi (FA)',
  at: [0, 280],
  y: 15.1,
  turn: -0.0349,
  outline: [
    [64.3, 2.1],
    [70.3, -3.3],
    [75.3, -3.3],
    [75.3, -5.4],
    [80.6, -5.4],
    [80.6, -3.2],
    [86.5, -3.2],
    [86.5, -5.1],
    [91.8, -5.1],
    [91.8, -3.2],
    [95.9, -3.2],
    [95.9, 2.7],
    [98.7, 2.7],
    [98.7, 9.7],
    [81.8, 9.7],
    [81.8, 12.1],
    [83.6, 12.1],
    [83.6, 17.3],
    [81.8, 17.3],
    [81.8, 23.1],
    [83.6, 23.1],
    [83.6, 28.3],
    [81.8, 28.3],
    [81.8, 30.5],
    [98, 30.5],
    [98, 38.8],
    [95.2, 38.8],
    [95.2, 43.5],
    [91.4, 43.5],
    [91.4, 45.7],
    [86.1, 45.7],
    [86.1, 43.5],
    [80, 43.5],
    [80, 45.7],
    [74.7, 45.7],
    [74.7, 43.5],
    [71.9, 43.5],
    [71.9, 41.7],
    [63.2, 41.7],
    [63.2, 45.5],
    [56.4, 45.5],
    [56.4, 41.7],
    [55.2, 41.7],
    [55.2, 15.7],
    [56.9, 15.7],
    [56.9, 9.2],
    [58.5, 9.2],
    [58.5, 5.1],
    [64.3, 5.1],
  ],
  style: {
    ...STUDIOS,
    floor: LINO,
    wall: {
      surface: 'paint',
      colour: 0xe9e6dd,
      wear: 0.25,
      dado: { high: 1.05, colour: 0xb4c2b0, wear: 0.25, line: { colour: 0x3f6b4a } },
      skirting: { colour: 0x33403a },
      casing: { colour: 0x3f6b4a },
    },
    ceiling: { surface: 'paint', colour: 0xebe9e3 },
    door: { color: GREEN },
    rail: { high: 1, colour: GREEN, hand: GREEN },
  },
  front: {
    wall: { surface: 'render', colour: CREAM, wear: 0.25 },
    windows: { every: 2.9, width: 0.85, group: 2, gap: 0.2, sill: 0.7, head: 2.9, panes: [1, 2], frame: DARK },
    base: { high: 0.6, out: 0.05, surface: 'stone', colour: 0xb3a68f },
    crown: { high: 0.5, out: 0.8, surface: 'metal', colour: 0x54463c, kind: 'eave' },
  },
  roof: { kind: 'pitched', parts: 'wings', slope: 0.28, eave: 0.7, surface: 'pantiles', colour: 0xa4553c, gutter: true },
  fronts: [
    [58.5, 6.5],
    [56.9, 12.5],
  ].map(near => ({ near, windows: null })), // against FB
  storeys: [
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          ...OFFICES,
          northWest: { use: 'sculptureStudio' },
          southWest: { use: 'gallery', floor: { surface: 'wood', colour: 0xa98a62 } },
          north1: { use: 'printShop' },
          north2: { use: 'pottery' },
          eastStairs: { things: underStairs([96.2, 6.7]) },
          inner2: { use: 'supplyRoom' },
          middle1: painting,
          middle2: painting,
          south1: seminar,
          south2: { use: 'computerRoom' },
          south3: { use: 'computerRoom' },
          hall: {
            doors: [
              {
                at: [55.2, 24.4],
                glazed: { wide: 7, high: 3, across: 7, up: [2.3, 0.7], frame: DARK, doors: [0.22, 0.5, 0.78] },
                wide: 1.6,
                high: 2.3,
                leaves: 2,
                look: { color: DARK, panes: true },
                name: 'main',
              },
            ],
            things: [
              { thing: 'doormat', places: [[56.5, 24.4, Math.PI / 2]] },
              {
                thing: 'noticeBoard',
                places: [
                  [60, 18.52, 0],
                  [63, 18.52, 0],
                ],
                y: 0.9,
              },
              { thing: 'glassRefrigerator', places: [[57, 32.6, Math.PI]] },
              { thing: 'hungScreen', places: [[60.6, 21.4, 0]] },
              { thing: 'modelOnPlinth', shows: 'quarter', places: [[58, 28.6, 0.2]] },
              { thing: 'modelOnPlinth', places: [[59.8, 29.6, -0.3]], seed: 5 },
              { thing: 'pottedPlant', wide: 0.6, places: [[56.4, 19.4, 0], [56.3, 30.6, 1]] }, // prettier-ignore
              { thing: 'footTable', places: [[61.5, 26.4, 0]] },
              {
                thing: 'tubChair',
                places: [
                  [60.3, 26.4, Math.PI / 2],
                  [62.7, 26.4, -Math.PI / 2],
                ],
                cloth: GREEN,
              },
            ],
          },
        },
        { signs: 'FA-0' },
      ),
    },
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          ...OFFICES,
          northWest: drawing,
          southWest: drawing,
          north1: { use: 'sculptureStudio' },
          north2: drawing,
          middle1: { use: 'paintingStudio' },
          middle2: { use: 'paintingStudio' },
          south1: seminar,
          south2: drawing,
          south3: { use: 'printShop' },
          hall: { things: [{ thing: 'hungScreen', places: [[60, 24, Math.PI / 2]] }] },
        },
        { signs: 'FA-1' },
      ),
    },
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          ...OFFICES,
          northWest: drawing,
          southWest: painting,
          north1: { use: 'paintingStudio' },
          north2: seminar,
          middle1: drawing,
          middle2: { use: 'computerRoom' },
          south1: seminar,
          south2: drawing,
          south3: { use: 'photoStudio' },
          hall: { things: [{ thing: 'paddedBench', places: [[60, 19.2, 0]] }] },
        },
        { signs: 'FA-2' },
      ),
    },
    {
      height: 3.7,
      rooms: roomsTold(
        WALLS,
        {
          ...OFFICES,
          northWest: painting,
          southWest: painting,
          north1: drawing,
          north2: drawing,
          middle1: painting,
          middle2: drawing,
          south1: office,
          south2: seminar,
          south3: drawing,
          hall: {
            things: [
              {
                thing: 'plinth',
                places: [
                  [59, 23, 0],
                  [61, 26, 0],
                ],
              },
            ],
          },
        },
        { signs: 'FA-3' },
      ),
    },
  ],
};

/** What stands outside it: five broad pale steps with a green rail in the middle, a landing, a flat grey roof over the row of doors. */
export const around = {
  services: { pipes: 13, boxes: 0.04, seed: 13 },
  aprons: [
    {
      outline: [
        [52.4, 19],
        [55.2, 19],
        [55.2, 29.8],
        [52.4, 29.8],
      ],
      y: 0,
      surface: 'stone',
      colour: 0xd6cebd,
    },
    {
      outline: [
        [43.4, 15],
        [50.4, 15],
        [50.4, 33.8],
        [43.4, 33.8],
      ],
      y: -0.85,
      surface: 'flags',
      colour: 0xd0ccc2,
    },
  ],
  flights: [
    {
      from: [50.4, 24.4],
      to: [52.4, 24.4],
      y0: -0.85,
      y1: 0,
      width: 10.8,
      steps: 5,
      surface: 'stone',
      colour: 0xd6cebd,
      rail: { at: [0.5], colour: GREEN },
    },
  ],
  things: [
    {
      thing: 'doorCanopy',
      wide: 8.4,
      deep: 2.7,
      high: 3.3,
      thick: 0.3,
      of: 'iron',
      color: 0x9da2a3,
      posts: 0,
      lamps: 4,
      places: [[55.2, 24.4, -Math.PI / 2]],
    },
    { thing: 'wallName', text: 'FA', high: 0.6, y: 3.64, places: [[52.62, 27.6, -Math.PI / 2]], color: GREEN },
    { thing: 'bench', places: [[54.6, 18, -Math.PI / 2]] },
  ],
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'yard', eye: [36, 1, 34], look: [57, 5, 22] },
  { name: 'door', eye: [46.5, 0.9, 21], look: [55.2, 1.9, 25] },
  { name: 'back', eye: [116, 0.6, 40], look: [88, 6, 20] },
  { name: 'hall', eye: [56.3, 1.7, 19.4], look: [62.5, 1.3, 27] },
  { name: 'gallery', eye: [56.4, 1.7, 34], look: [66, 1.4, 41] },
  { name: 'pottery', eye: [81.6, 1.7, 0.6], look: [94, 0.9, -4] },
  { name: 'painting studio', eye: [70, 1.7, 19.2], look: [82, 1, 11] },
];

/** Its name over its roof and on the maps: `h`, metres over the ground at which it stands. */
export const place = {
  name: 'FA · Güzel Sanatlar, Tasarım ve Mimarlık Fakültesi',
  x: 75.3,
  z: 302.6,
  h: 18,
  desc: 'Painting and drawing studios round their corridors, with a gallery beside the door.',
};

/** What the map and the pictures tell of it. */
export const known = [
  'outline (map)',
  'five broad pale steps with a green rail in the middle, a landing, a row of dark-framed glass doors 7 m wide under a flat canopy of grey metal; a yard of white slabs with brown bands',
  'two doors on the east for need only (map)',
];
/** What no source shows and is made up here. */
export const guessed = ['the walls within and what most rooms are', 'the windows of the other sides', 'the bench'];
/** Who is where at which hours of a working day in term: `{ storey, room, does, hours, people }`, `people` at the fullest; `outside` is what stands around the house. */
export const life = [
  { storey: 0, room: 'hall', does: 'they come and go, two sit over a drink, one reads the notices', hours: [[8.3, 22]], people: 8 },
  {
    storey: 0,
    room: 'north2',
    does: 'a pottery class: two at the wheels, the others at the tables',
    hours: [
      [9.67, 12.5],
      [14, 17],
    ],
    people: 10,
  },
  {
    storey: 0,
    room: 'northWest',
    does: 'wood and wire are bent and glued',
    hours: [
      [9.67, 12.5],
      [13.67, 18],
    ],
    people: 8,
  },
  {
    storey: 0,
    room: 'southWest',
    does: 'an exhibition; in the evening its opening, with many',
    hours: [
      [10, 18],
      [18.5, 20.5],
    ],
    people: 15,
  },
  {
    storey: 0,
    room: 'middle1',
    does: 'painting at the easels',
    hours: [
      [9.67, 12.5],
      [14, 19],
    ],
    people: 9,
  },
  {
    storey: 0,
    room: 'south2',
    does: 'a class at the computers',
    hours: [
      [8.67, 12.5],
      [13.67, 17.5],
    ],
    people: 14,
  },
  {
    storey: 1,
    room: 'northWest',
    does: 'a class draws after a model of plaster',
    hours: [
      [9.67, 12.5],
      [13.67, 17.5],
    ],
    people: 14,
  },
  { storey: 1, room: 'middle1', does: 'drawing until late', hours: [[13.67, 24]], people: 8 },
  {
    storey: 2,
    room: 'south1',
    does: 'a seminar',
    hours: [
      [9.67, 11.5],
      [13.67, 16.5],
    ],
    people: 9,
  },
  {
    storey: 3,
    room: 'southWest',
    does: 'large pictures, two paint standing',
    hours: [
      [10, 13],
      [14, 20],
    ],
    people: 5,
  },
  {
    storey: 0,
    room: 'outside',
    does: 'they sit on the steps and on the bench in the sun, one with a folder of drawings',
    hours: [[10, 18]],
    people: 7,
  },
];
