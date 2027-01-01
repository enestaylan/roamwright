/**
 * Art, design and architecture, FB (OpenStreetMap way 1317147999; map data © OpenStreetMap contributors, ODbL), in the frame the four houses round the column court
 * share. Known: outline, the row of dark doors on the west at the head of 8 grey steps, a hall for lectures and films, washrooms and drinking water on the north side,
 * the numbers and uses in the teaching directory. Guessed: the partitions, seating and finishes.
 *
 * @module
 */
import { assignment, CLEARED, DISPLAY, DRAWING, paintingStudio } from '../data/drawing-studios.js';
import { roomsTold } from 'roamwright/geometry/premises/rooms-told.js';
import { AUDIENCE, STUDIOS } from '../dress.js';

const CREAM = 0xdedaca,
  DARK = 0x26262a,
  PLUM = 0x5a2a3a;

const STONE = { surface: 'stone', colour: 0x8f8a82, wear: 0.15 },
  LINO = { surface: 'paint', colour: 0x7c8078, wear: 0.4 };

const STAIR = { area: [38.4, -14.6, 44, -11.2], up: '-x', turns: 1, wide: 1.6, surface: 'stone', colour: 0x8a857d, rail: { colour: DARK } };

// The short return at the north exit is part of the corridor, clear of the washrooms.
const WASHROOMS = {
  name: 'washrooms',
  use: 'washroom',
  floor: { surface: 'tile', colour: 0xa9aaa6 },
  wall: { surface: 'tile', colour: 0xe4e4e0, dado: null, skirting: null },
  doors: ['spine'],
};
const EXIT = {
  cut: 'x',
  at: [59.4],
  parts: [
    WASHROOMS,
    {
      name: 'escape',
      sides: { corridorNorth: 'open' },
      floor: STONE,
      doors: [{ at: [62.5, -16.1], name: 'north escape', wide: 1, leaves: 1, barred: true, look: { color: DARK, closer: true } }],
    },
  ],
};
const door = to => [{ to, along: 0.25, wide: 1.1 }];
const NORTH_ROOMS = {
  cut: 'x',
  at: [49.8, 61],
  parts: ['north1', 'north2', 'north3'].map(name => ({ name, doors: door('corridorNorth') })),
};
const EAST_ROOMS = ['east1', 'east2', 'east3'].map(name => ({ name, doors: door('spine') }));
const [STAIRS, HALL] = ['stairs', 'hall'].map(name => ({ name, sides: { spine: 'open' }, floor: STONE }));
const CORRIDOR = { name: 'corridorNorth', use: 'studyCorridor', sides: { spine: 'open' }, floor: STONE };
const SPINE = { name: 'spine', use: 'studyCorridor', floor: STONE };
const wings = (washrooms, south) => [
  { cut: 'z', at: [-9.6, 2.6], parts: [STAIRS, HALL, { name: south }] },
  SPINE,
  { cut: 'z', at: [-15.4, -7, 2], parts: [washrooms, ...EAST_ROOMS] },
];
const walls = (washrooms, south) => ({
  cut: 'z',
  at: [-21.6, -18.8],
  parts: [NORTH_ROOMS, CORRIDOR, { cut: 'x', at: [46, 49], parts: wings(washrooms, south) }],
});
const UPPER = walls(WASHROOMS, 'theatre');
const STOREY = { height: 3.7, stairs: [STAIR] };

const seminar = { use: 'seminarRoom' };
// The two halves of the cinema share the same acoustic lining. Only the upper one has a lid.
const CINEMA = {
  blind: true,
  wall: { surface: 'cloth', colour: 0x49323b, dado: null, skirting: null },
  ceiling: { surface: 'panel', colour: 0x302e34 },
  lamps: { size: 0.16, every: 3.8, power: 0.32, colour: 0xffdfb7 },
};
// All three stages end at the inner face of the partition. Keep the front edge and the seats in place.
const BACK = 2.675;
const FILM = {
  ...CINEMA,
  dressing: AUDIENCE,
  towards: '-z',
  serves: 'lectureRoom',
  hall: {
    foot: [39.7, (BACK + 4.9) / 2],
    yaw: Math.PI,
    kind: 'auditorium',
    rows: 7,
    wide: 7.4,
    deep: 0.9,
    rise: 0.22,
    gap: 1.6,
    floor: { floor: 0x38343a, edge: 0x998267, stepLight: 0xffb45f },
    seats: { cloth: PLUM },
    stage: { deep: 4.9 - BACK, wood: 0x90684e },
    boards: { thing: 'rollScreen', wide: 5.2, high: 2.925, y: 0, from: 2.05, color: DARK },
  },
  floor: { surface: 'cloth', colour: 0x2d2a30 },
  doors: [{ to: 'hall', at: [35, 2.6], wide: 1.8, leaves: 2, look: { color: DARK } }],
  things: [
    { thing: 'lectern', places: [[43, 4, 0]], y: 0.2 },
    { thing: 'equipmentRack', places: [[45.2, 3.1, 0]] },
    {
      thing: 'doorCurtain',
      places: [
        [36.56, BACK, 0],
        [42.84, BACK, 0],
      ],
      y: 5.24,
      long: 4.92,
      wide: 0.74,
      over: 0.04,
      out: 0.13,
      rings: 0,
      bars: false,
      cloth: { cloth: 0x762e3a, deep: 0.07, folds: 6, weight: 0 },
    },
    {
      thing: 'roundSpeaker',
      places: [
        [35.4, BACK, 0],
        [44, BACK, 0],
      ],
      y: 3.8,
    },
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
    { thing: 'extinguisher', places: [[44.25, BACK, 0]], y: 0.45 },
  ],
};

// The two single-storey halls above the cinema have a shallow rake and an entrance on the level beside the dais.
const DAIS = {
  foot: [39.7, (BACK + 4.75) / 2],
  yaw: Math.PI,
  deep: 0.96,
  gap: 2,
  stage: { deep: 4.75 - BACK, wide: 8.6, wood: 0xb98d58 },
};
const THEATRE = {
  serves: 'lectureRoom',
  doors: [{ to: 'spine', at: [46, 5.3], wide: 1.6, leaves: 2 }],
  wall: { surface: 'paint', colour: 0xe9e6dd, dado: null },
  things: [
    { thing: 'equipmentRack', places: [[34.2, 3.2, 0]] },
    { thing: 'wallClock', places: [[44.6, 2.73, 0]], y: 2.35 },
    { thing: 'lectern', places: [[36.4, 4.1, 0]], y: 0.2 },
  ],
};
const LECTURE = {
  ...THEATRE,
  hall: {
    ...DAIS,
    wide: 8.6,
    rows: 6,
    rise: 0.13,
    aisles: [[0, 1.2]],
    boards: { thing: 'slidingBoards', wide: 4.8, high: 1.05 },
    desks: { wood: 0xe1d7c6, paint: 0x39373a },
    seats: { wood: 0x39373a },
  },
  things: [
    ...THEATRE.things,
    { thing: 'tubeTable', places: [[42, 4, 0]], y: 0.2, wide: 1.6, deep: 0.7 },
    { thing: 'laptop', places: [[41.7, 4, Math.PI]], y: 0.94 },
    { thing: 'papers', places: [[42.45, 4, 0.2]], y: 0.94 },
  ],
};
const AUDITORIUM = {
  ...THEATRE,
  hall: {
    ...DAIS,
    kind: 'auditorium',
    rows: 7,
    // Each curved row grows at both ends. The last must clear the chamfer of the west wall.
    wide: 7.2,
    radius: 14,
    rise: 0.16,
    boards: { thing: 'wallScreen', wide: 4, high: 2.25, y: 1.925 },
    seats: { cloth: 0x243970 },
    floor: { floor: 0x676568 },
  },
  floor: { surface: 'cloth', colour: 0x676568 },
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
    things: { artSeed: 2 },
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
    wall: { surface: 'render', colour: CREAM, wear: 0.08 },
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
  ],
  storeys: [
    {
      ...STOREY,
      rooms: roomsTold(
        walls(EXIT, 'film'),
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
        { signs: { north1: 'FB-Z06', film: 'FB-22' } },
      ),
    },
    {
      ...STOREY,
      rooms: roomsTold(
        walls(WASHROOMS, 'film'),
        {
          north1: paintingStudio('fields', 'linen'),
          north2: assignment(DISPLAY, 'layout'),
          north3: assignment(DRAWING, 'colour'),
          east1: assignment(DRAWING, 'mass'),
          east2: paintingStudio('land', 'slate'),
          east3: assignment(CLEARED, 'section'),
          film: { ...CINEMA, over: 'film' },
          hall: {
            things: [
              { thing: 'modelOnPlinth', places: [[37, -1.2, 0.2]] },
              { thing: 'castOnPlinth', places: [[40, -1, -0.3]] },
              { thing: 'paddedBench', places: [[38, -5.8, 0]], wide: 2.3, cloth: PLUM },
            ],
          },
        },
        { signs: { north1: 'FB-110', north2: 'FB-114', north3: 'FB-115', east1: 'FB-119', east2: 'FB-120', east3: 'FB-121' } },
      ),
    },
    {
      ...STOREY,
      rooms: roomsTold(
        UPPER,
        {
          north1: { use: 'photoStudio' },
          north2: seminar,
          north3: { use: 'darkroom' },
          east1: assignment(DRAWING, 'layout'),
          east2: paintingStudio('stillLife', 'charcoal'),
          east3: assignment(DRAWING, 'landscape'),
          theatre: LECTURE,
          hall: {
            things: [
              { thing: 'paddedBench', places: [[36, -6.3, 0]], wide: 2.6 },
              { thing: 'hungScreen', places: [[37, -1.4, 0.18]], leaves: 2 },
              { thing: 'modelOnPlinth', places: [[39.5, -1.5, -0.3]] },
            ],
          },
        },
        { signs: { theatre: 'FB-209', north1: 'FB-212', north3: 'FB-216', east1: 'FB-219', east2: 'FB-220', east3: 'FB-221' } },
      ),
    },
    {
      height: 3.7,
      rooms: roomsTold(
        UPPER,
        {
          north1: { use: 'classroom', towards: '+x' },
          north2: { use: 'computerRoom' },
          north3: assignment(DRAWING, 'site'),
          east1: assignment(DRAWING, 'line'),
          east2: paintingStudio('sketch', 'ochre'),
          east3: assignment(DRAWING, 'colour'),
          theatre: AUDITORIUM,
          hall: {
            things: [
              { thing: 'hungScreen', places: [[38, -4, Math.PI / 2]] },
              { thing: 'paddedBench', places: [[35.4, -4, Math.PI / 2]], wide: 2.4, cloth: 0x384957 },
              { thing: 'castOnPlinth', places: [[39.1, -1.2, -0.5]] },
            ],
          },
        },
        { signs: { theatre: 'FB-309', north1: 'FB-310', north2: 'FB-314', east1: 'FB-319', east2: 'FB-320', east3: 'FB-321' } },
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
  { name: 'film hall', eye: [39.7, 2.95, 12.45], look: [39.7, 3.1, 2.8] },
  { name: 'screening', eye: [39.7, 13.55, 12.4], look: [39.7, 12.9, 2.8] },
  { name: 'sound studio', eye: [62.6, 1.7, -23.4], look: [70, 0.9, -29] },
  { name: 'drawing studio', eye: [62.6, 5.4, -23.4], look: [70, 4.6, -29] },
];

/** Its name over its roof and on the maps: `h`, metres over the ground at which it stands. */
export const place = {
  name: 'FB · Güzel Sanatlar, Tasarım ve Mimarlık Fakültesi',
  x: 52.3,
  z: 271.8,
  h: 18,
  desc: 'Sound recording, photography and a small cinema, up the broad steps from the column court.',
};

/** What the map and the pictures tell of it. */
export const known = [
  'outline and emergency exit (map)',
  'sixteen room numbers and fourteen uses in the teaching directory, the photo studio 212 and darkroom 216',
  'the row of dark glass doors on the column court, up seven or eight grey steps 8 m wide between stone planters, red awnings and small tables before it',
  'a cinema of plum-coloured seats, FB-22; dark-framed windows in upright pairs',
];
/** What no source shows and is made up here. */
export const guessed = [
  'the partitions and room positions, including the two halls above the cinema',
  'the seats and finishes, the kinds of studios and the uses of 219 and 221',
  'the blind walls, side curtains, screen and step lights of the cinema, and the exhibitions upstairs',
  'the windows of the north, east and south sides',
  'three awnings, their breadth',
];
