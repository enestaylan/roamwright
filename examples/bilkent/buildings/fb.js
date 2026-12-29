/**
 * Art, design and architecture, FB (OpenStreetMap way 1317147999; map data © OpenStreetMap contributors, ODbL), in the frame the four houses round the column court
 * share. Known: outline, the row of dark doors on the west at the head of 8 grey steps, a hall for lectures and films, washrooms and drinking water on the north side,
 * numbers from Z06 to 321. Guessed: the walls within, the hall's seats.
 *
 * @module
 */
import { roomsTold } from 'roamwright/geometry/premises/rooms-told.js';
import { STUDIOS } from '../dress.js';

const CREAM = 0xd8cdb2,
  DARK = 0x26262a,
  PLUM = 0x5a2a3a;

const STONE = { surface: 'stone', colour: 0x8f8a82, wear: 0.15 },
  LINO = { surface: 'paint', colour: 0x7c8078, wear: 0.4 };

const STAIR = { area: [38.4, -14.6, 44, -11.2], up: '-x', turns: 1, wide: 1.6, surface: 'stone', colour: 0x8a857d, rail: { colour: DARK } };

// The walls of a storey, alike in all four; `sign` is a door's number.
const door = (to, sign, more = {}) => [{ to, along: 0.25, wide: 1.1, sign, ...more }];
const WALLS = {
  cut: 'z',
  at: [-21.6, -18.8],
  parts: [
    { cut: 'x', at: [49.8, 61], parts: [6, 7, 8].map((sign, i) => ({ name: `north${i + 1}`, doors: door('corridorNorth', sign) })) },
    { name: 'corridorNorth', use: 'studyCorridor', sides: { spine: 'open' }, floor: STONE },
    {
      cut: 'x',
      at: [46, 49],
      parts: [
        {
          cut: 'z',
          at: [-9.6, 2.6],
          parts: [
            { name: 'stairs', sides: { spine: 'open' }, floor: STONE },
            { name: 'hall', sides: { spine: 'open' }, floor: STONE },
            { name: 'film' },
          ],
        },
        { name: 'spine', use: 'studyCorridor', floor: STONE },
        {
          cut: 'z',
          at: [-15.4, -7, 2],
          parts: [
            {
              name: 'washrooms',
              use: 'washroom',
              floor: { surface: 'tile', colour: 0xa9aaa6 },
              wall: { surface: 'tile', colour: 0xe4e4e0, dado: null, skirting: null },
              doors: ['spine'],
            },
            { name: 'east1', doors: door('spine', 15) },
            { name: 'east2', doors: door('spine', 19) },
            { name: 'east3', doors: door('spine', 21) },
          ],
        },
      ],
    },
  ],
};
const STOREY = { height: 3.7, stairs: [STAIR] };

const drawing = { use: 'drawingStudio' },
  seminar = { use: 'seminarRoom' },
  office = { use: 'office' };
const studio = { doors: door('spine', 22, { along: 0.3, wide: 1.6, leaves: 2 }) };
const FILM = {
  serves: 'lectureRoom',
  hall: {
    foot: [39.7, 4],
    yaw: Math.PI,
    kind: 'auditorium',
    rows: 7,
    wide: 7.4,
    deep: 0.9,
    rise: 0.22,
    gap: 1.6,
    stage: { deep: 1.8 },
    boards: { thing: 'wallScreen', wide: 4.4, y: 1.2 },
  },
  floor: { surface: 'cloth', colour: 0x2d2a30 },
  wall: { surface: 'cloth', colour: PLUM },
  ceiling: { surface: 'panel', colour: 0x2e2c30, high: 6.4 },
  doors: [{ to: 'hall', at: [35, 2.6], wide: 1.8, leaves: 2, look: { color: DARK }, sign: 'FB-22' }],
  things: [
    { thing: 'lectern', places: [[43, 4, 0]], y: 0.2 },
    { thing: 'equipmentRack', places: [[45.2, 3.1, 0]] },
    { thing: 'softLight', places: [[44.2, 3.3, 0.5]] },
    { thing: 'footTable', places: [[37.4, 3.7, 0]], y: 0.2 },
    {
      thing: 'tubChair',
      places: [
        [36.6, 3.5, 0.6],
        [38.2, 3.5, -0.6],
      ],
      y: 0.2,
    }, // two sit here and speak of the film
    { thing: 'microphone', places: [[37.3, 3.8, 0]], y: 0.94 },
    { thing: 'waterBottle', places: [[37.55, 3.6, 0]], y: 0.94 },
    { thing: 'extinguisher', places: [[36.4, 2.72, 0]], y: 0.45 },
  ],
};

/** The house as a plan. */
export default {
  name: 'Güzel Sanatlar, Tasarım ve Mimarlık Fakültesi (FB)',
  at: [0, 280],
  y: 13.55,
  turn: -0.0349,
  outline: [
    [38.8, -29.1],
    [41.7, -29.1],
    [41.7, -31.5],
    [46.9, -31.5],
    [46.9, -29.1],
    [52.7, -29.1],
    [52.7, -31.5],
    [58, -31.5],
    [58, -29.1],
    [63.8, -29.1],
    [63.8, -31.5],
    [69, -31.5],
    [69, -29.1],
    [72.7, -29.1],
    [72.7, -23.6],
    [75.5, -23.6],
    [75.5, -16.1],
    [59.4, -16.1],
    [59.4, -13.9],
    [61.2, -13.9],
    [61.2, -8.9],
    [59.1, -8.9],
    [59.1, -2.9],
    [60.7, -2.9],
    [60.7, 2.4],
    [58.5, 2.4],
    [58.5, 9.2],
    [56.9, 9.2],
    [56.9, 15.6],
    [45, 15.6],
    [45, 17.3],
    [38.4, 17.3],
    [33, 12.1],
    [33, -10.3],
    [34.5, -10.3],
    [34.5, -17.1],
    [36.6, -17.1],
    [36.6, -20.4],
    [38.8, -20.4],
  ],
  style: {
    ...STUDIOS,
    floor: LINO,
    wall: {
      surface: 'paint',
      colour: 0xe9e6dd,
      wear: 0.25,
      dado: { high: 1.05, colour: 0xb7bdb4, wear: 0.25, line: { colour: 0x5a2a3a } },
      skirting: { colour: 0x33302f },
      casing: { colour: 0x40352e },
    },
    ceiling: { surface: 'panel', colour: 0xebe9e3 },
    door: { color: 0x40352e },
    rail: { high: 1, colour: DARK, hand: DARK },
  },
  front: {
    wall: { surface: 'render', colour: CREAM, wear: 0.25 },
    windows: { every: 2.9, width: 0.85, group: 2, gap: 0.2, sill: 0.7, head: 2.9, panes: [1, 2], frame: DARK },
    base: { high: 0.8, out: 0.05, surface: 'stone', colour: 0xa79c88 },
    crown: { high: 0.4, out: 0.7, surface: 'metal', colour: 0x4d4038, kind: 'eave' },
  },
  roof: { kind: 'pitched', parts: 'wings', slope: 0.28, eave: 0.7, surface: 'pantiles', colour: 0xa4553c, gutter: true },
  fronts: [
    ...[
      [38.8, -26],
      [36.6, -18.7],
      [34.5, -13.7],
      [58.5, 6],
      [56.9, 12],
    ].map(near => ({ near, windows: null })), // against FC and FA
    { near: [35.7, 14.7], storeys: [0, 1], windows: null },
    { near: [41.7, 17.3], storeys: [0, 1], windows: null },
  ],
  storeys: [
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          north1: { use: 'printShop' },
          north2: { use: 'workshop' },
          north3: { use: 'soundStudio' },
          east1: { use: 'computerRoom' },
          east2: { use: 'computerRoom' },
          east3: seminar,
          film: FILM,
          hall: {
            doors: [
              {
                at: [33, -3.4],
                glazed: { wide: 8, high: 2.9, across: 8, up: [2.3, 0.6], frame: DARK, doors: [0.2, 0.5, 0.8] },
                wide: 1.8,
                high: 2.3,
                leaves: 2,
                look: { color: DARK, panes: true },
                name: 'main',
              },
            ],
            things: [
              { thing: 'doormat', places: [[34.3, -3.4, Math.PI / 2]] },
              {
                thing: 'framedPicture',
                places: [
                  [39, 2.47, Math.PI],
                  [41.5, 2.47, Math.PI],
                ],
                y: 1.1,
                wide: 1.2,
                high: 1.6,
              },
              { thing: 'paddedBench', places: [[41, -8.8, 0]] },
              { thing: 'modelOnPlinth', places: [[38, -8, 0.4]] },
              { thing: 'pottedPlant', wide: 0.6, places: [[34.4, 1.4, 0]] },
              { thing: 'hungScreen', places: [[42, -4, Math.PI / 2]] },
            ],
          },
        },
        { signs: 'FB-Z' },
      ),
    },
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          north1: { use: 'photoStudio' },
          north2: seminar,
          north3: drawing,
          east1: drawing,
          east2: seminar,
          east3: { use: 'computerRoom' },
          film: { over: 'film' },
          hall: {
            things: [
              {
                thing: 'plinth',
                places: [
                  [37, -3, 0],
                  [40, -1, 0],
                ],
              },
            ],
          },
        },
        { signs: 'FB-1' },
      ),
    },
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          north1: { use: 'photoStudio' },
          north2: seminar,
          north3: { use: 'darkroom' },
          east1: drawing,
          east2: office,
          east3: drawing,
          film: { ...studio, use: 'paintingStudio' },
          hall: { things: [{ thing: 'paddedBench', places: [[36, -9, 0]] }] },
        },
        { signs: 'FB-2' },
      ),
    },
    {
      height: 3.7,
      rooms: roomsTold(
        WALLS,
        {
          north1: drawing,
          north2: office,
          north3: drawing,
          east1: drawing,
          east2: office,
          east3: office,
          film: { ...studio, ...drawing },
          hall: { things: [{ thing: 'hungScreen', places: [[38, -4, Math.PI / 2]] }] },
        },
        { signs: 'FB-3' },
      ),
    },
  ],
};

/** What stands outside it: eight grey steps between stone planters up to a terrace with red awnings and small tables. */
export const around = {
  services: { pipes: 14, boxes: 0.04, seed: 14 },
  aprons: [
    {
      outline: [
        [30.6, -10.3],
        [33, -10.3],
        [33, 8.4],
        [30.6, 8.4],
      ],
      y: 0,
      surface: 'flags',
      colour: 0xb4aea2,
    },
  ],
  flights: [
    {
      from: [27.9, -3.4],
      to: [30.6, -3.4],
      y0: -1.35,
      y1: 0,
      width: 8,
      steps: 8,
      surface: 'granite',
      colour: 0x8d8c89,
      cheeks: { width: 1.2, rise: 0.45, surface: 'stone', colour: 0xc0b7a4 },
      rail: { at: [0.5], colour: DARK },
    },
  ],
  things: [
    {
      thing: 'domeAwning',
      wide: 3,
      deep: 1.5,
      high: 2.5,
      color: 0xa32a2c,
      places: [
        [33, -9.2, -Math.PI / 2],
        [33, 2.4, -Math.PI / 2],
        [33, 6, -Math.PI / 2],
      ],
    },
    {
      thing: 'footTable',
      places: [
        [31.8, -8.9, 0],
        [31.8, 2.6, 0],
        [31.8, 5.6, 0],
      ],
    },
    {
      thing: 'paddedChair',
      places: [
        [31.8, -9.7, 0],
        [31.8, 1.8, 0],
        [31.8, 3.4, Math.PI],
        [31.8, 4.8, 0],
        [31.8, 6.4, Math.PI],
      ],
      cloth: 0x7a2f2a,
    },
    { thing: 'wallName', text: 'FB', high: 0.62, y: 3.7, places: [[32.93, -3.4, -Math.PI / 2]], color: DARK },
  ],
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'column court', eye: [10, 0.4, 2], look: [33, 4, -4] },
  { name: 'steps', eye: [25.6, 0.5, -0.5], look: [33, 1.2, -4.5] },
  { name: 'back', eye: [92, 2, -36], look: [66, 6, -14] },
  { name: 'hall', eye: [34.4, 1.7, -7.5], look: [41, 1.4, -1] },
  { name: 'film hall', eye: [38.6, 1.8, 5], look: [44, 2.4, 14] },
  { name: 'pottery', eye: [62.6, 1.7, -23.4], look: [70, 0.9, -29] },
  { name: 'drawing studio', eye: [62.6, 5.4, -23.4], look: [70, 4.6, -29] },
];

/** Its name over its roof and on the maps: `h`, metres over the ground at which it stands. */
export const place = {
  name: 'FB · Güzel Sanatlar, Tasarım ve Mimarlık Fakültesi',
  x: 52.3,
  z: 271.8,
  h: 18,
  desc: 'Pottery, photographs and a small cinema, up the broad steps from the column court.',
};

/** What the map and the pictures tell of it. */
export const known = [
  'outline (map)',
  'the row of dark glass doors on the column court, up seven or eight grey steps 8 m wide between stone planters, red awnings and small tables before it',
  'a cinema of plum-coloured seats, FB-22; dark-framed windows in upright pairs',
];
/** What no source shows and is made up here. */
export const guessed = [
  'the walls within and what most rooms are',
  'the windows of the north, east and south sides',
  'three awnings, their breadth',
];
/** Who is where at which hours of a working day in term: `{ storey, room, does, hours, people }`, `people` at the fullest; `outside` is what stands around the house. */
export const life = [
  {
    storey: 0,
    room: 'film',
    does: 'a film lecture in the afternoon, a film for all in the evening, the lamps low',
    hours: [
      [13.67, 16.5],
      [19, 21.5],
    ],
    people: 60,
  },
  {
    storey: 0,
    room: 'north3',
    does: 'a pottery class: two at the wheels, the others at the tables, one takes pots from the shelf',
    hours: [
      [9.67, 12.5],
      [14, 17],
    ],
    people: 9,
  },
  {
    storey: 0,
    room: 'north1',
    does: 'sawing and planing at the benches',
    hours: [
      [9.67, 12.5],
      [13.67, 18],
    ],
    people: 7,
  },
  {
    storey: 0,
    room: 'east1',
    does: 'a class cuts films at the computers',
    hours: [
      [8.67, 12.5],
      [13.67, 20],
    ],
    people: 12,
  },
  { storey: 0, room: 'hall', does: 'they come and go, two on the bench, one before the pictures', hours: [[8.3, 21.7]], people: 7 },
  { storey: 0, room: 'outside', does: 'they sit at the small tables under the awnings in the sun', hours: [[10, 18]], people: 5 },
  { storey: 1, room: 'north1', does: 'pictures are taken before the paper wall', hours: [[13.67, 17.5]], people: 5 },
  {
    storey: 1,
    room: 'north3',
    does: 'a class draws at the tables',
    hours: [
      [9.67, 12.5],
      [13.67, 17.5],
    ],
    people: 14,
  },
  {
    storey: 2,
    room: 'film',
    does: 'painting at the easels round a still life',
    hours: [
      [9.67, 12.5],
      [14, 18],
    ],
    people: 10,
  },
  { storey: 3, room: 'film', does: 'drawing until late', hours: [[13.67, 23.5]], people: 8 },
];
