/**
 * Art, design and architecture, FA (OpenStreetMap way 1317148000; map data © OpenStreetMap contributors, ODbL), in the frame the four houses round the column court
 * share. Known: outline (a horseshoe open to the east), the row of glass doors 7 m wide on the west at the head of 5 pale steps, two doors for escape to the yard,
 * nine teaching room numbers from the room directory. Guessed: where each room lies.
 *
 * @module
 */
import * as studios from '../data/drawing-studios.js';
import { bandedPaving } from 'roamwright/geometry/ground/banded-paving.js';
import { roomsTold } from 'roamwright/geometry/premises/rooms-told.js';
import { underStairs } from 'roamwright/geometry/premises/art-school-dressing.js';
import { GLAZED_STUDIOS } from '../dress.js';

const CREAM = 0xe3e5d3,
  DOOR_FRAME = 0x0e0e0d,
  GLASS = 0x23322c,
  SPANDREL = { surface: 'metal', colour: 0x39383e },
  DARK = 0x2a2a2c,
  GREEN = 0x3f6b4a;

// On the car park side a single frame holds three lights. Only the narrow slot runs through the floor lines.
const CASEMENT = { group: 1, width: 2.05, every: 4.4, sill: 1.02, head: 2.72, panes: [3, 2], stain: 0.12 };
const EXIT = { wide: 1, leaves: 1, barred: true, look: { color: DARK, closer: true } };
const SLOT = { group: 1, width: 1.16, sill: 0.45, head: 3.1, panes: [2, 2], under: SPANDREL, over: SPANDREL };

// The chips continue across the landings without paving joints (inside 173 and 174).
const TERRAZZO = { surface: 'terrazzo', colour: 0x858589, wear: 0.14 },
  LINO = { surface: 'paint', colour: 0x86796a, wear: 0.4 };

// The grey metal doors of the drawing rooms open onto a paler, tiled floor (inside 127 and 172).
const METAL = 0x888986;
const [DRAWING, DISPLAY, CLEARED] = [studios.DRAWING, studios.DISPLAY, studios.CLEARED].map(room => ({
  ...room,
  wall: { casing: { colour: METAL, wide: 0.06 } },
  floor: { surface: 'tile', colour: 0xb9b9b6, wear: 0.18 },
}));

// One line on a blue ground beside the jamb (inside 173, 174 and 178).
const PLATE = { from: 0, wide: 0.25, high: 0.085, band: 0, color: 0x283580 };
// Only the main well has evidence for the red band at the floor edge (inside 175 and 178).
const STAIRS = [
  {
    area: [59.4, 28.8, 65.2, 32.4],
    up: '-x',
    turns: 1,
    wide: 1.7,
    surface: 'terrazzo',
    colour: 0x9b9996,
    rail: { parapet: { colour: 0xe3635e, gap: 0.26 } },
  },
  { area: [92.6, 5, 96.8, 8.4], up: '+x', turns: 1, wide: 1.5, surface: 'terrazzo', colour: 0x9b9996 },
];

// All four storeys share the walls. The directory is different on every floor.
const door = (to, more = {}) => [{ to, along: 0.25, wide: 1.1, ...more }];
const TO_SPINE = door('spine', { wide: 1.8, leaves: 2 });
const WALLS = {
  cut: 'x',
  at: [66, 69],
  parts: [
    {
      cut: 'z',
      at: [18.4, 33.2],
      parts: [
        { name: 'northWest', doors: door('spine', { along: 0.55, wide: 1.6, leaves: 2 }) },
        { name: 'hall', sides: { spine: 'open' }, floor: TERRAZZO },
        { name: 'southWest', doors: door('spine', { wide: 1.6, leaves: 2 }) },
      ],
    },
    { name: 'spine', use: 'studyCorridor', floor: TERRAZZO },
    {
      cut: 'z',
      at: [1.4, 4.2, 9.7, 30.5, 35.4, 38.2],
      parts: [
        {
          cut: 'x',
          at: [80.6],
          parts: [
            { name: 'north1', doors: door('corridorNorth') },
            { name: 'north2', doors: door('corridorNorth') },
          ],
        },
        { name: 'corridorNorth', use: 'studyCorridor', sides: { spine: 'open' }, floor: TERRAZZO },
        {
          cut: 'x',
          at: [77, 85, 91],
          parts: [
            ...[1, 2, 3].map(i => ({ name: `inner${i}`, doors: door('corridorNorth') })),
            { name: 'eastStairs', sides: { corridorNorth: 'open' }, floor: TERRAZZO },
          ],
        },
        {
          cut: 'z',
          at: [20.2],
          parts: [1, 2].map(i => ({ name: `middle${i}`, doors: TO_SPINE })),
        },
        { cut: 'x', at: [77, 85], parts: [4, 5, 6].map(i => ({ name: `inner${i}`, doors: door('corridorSouth') })) },
        { name: 'corridorSouth', use: 'studyCorridor', sides: { spine: 'open' }, floor: TERRAZZO },
        {
          cut: 'x',
          at: [77, 86],
          parts: [
            { name: 'south1', doors: door('corridorSouth') },
            { name: 'south2', doors: door('corridorSouth') },
            { name: 'south3', doors: [{ to: 'corridorSouth', at: [91.4, 38.2], wide: 1.1 }] },
          ],
        },
      ],
    },
  ],
};
const STOREY = { height: 3.7, stairs: STAIRS };

const office = { use: 'office' },
  seminar = { use: 'seminarRoom' },
  WASHROOM = {
    use: 'washroom',
    floor: { surface: 'tile', colour: 0xa9aaa6 },
    wall: { surface: 'tile', colour: 0xe4e4e0, dado: null, skirting: null },
  },
  OFFICES = { inner1: WASHROOM, inner2: office, inner3: office, inner4: office, inner5: office, inner6: office };

/** The foot of the steps, relative to the entrance floor. */
export const street = -0.85;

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
    ...GLAZED_STUDIOS,
    dressing: GLAZED_STUDIOS.dressing.map(rule => (rule.thing === 'roomSign' ? { ...rule, told: { plate: PLATE } } : rule)),
    things: { artSeed: 1, roomSign: { name: { color: 0xf5f5ef, high: 0.038, fit: 0.215 } } },
    // The room supplies the architrave on each side. Only the jamb and head belong to the glazed door.
    doors: {
      ...GLAZED_STUDIOS.doors,
      drawingStudio: { ...GLAZED_STUDIOS.doors.drawingStudio, of: 'iron', color: METAL, case: { trim: 0 } },
    },
    floor: LINO,
    wall: {
      surface: 'paint',
      colour: 0xf5f5f2,
      wear: 0.25,
      skirting: { high: 0.08, colour: 0x79797b },
      casing: { wide: 0.055, colour: 0x303136 },
    },
    ceiling: { surface: 'paint', colour: 0xf0f0ee },
    lamps: { colour: 0xfafafa, size: [1.26, 0.22] },
    door: { color: 0x412c29 },
    rail: { high: 1, colour: 0xf0eee9, hand: 0xc18d55 },
  },
  front: {
    wall: { surface: 'render', colour: CREAM, wear: 0.08 },
    windows: { every: 2.9, width: 0.85, group: 2, gap: 0.2, sill: 0.7, head: 2.9, panes: [1, 2], frame: DARK },
    bands: { low: -0.025, high: 0, out: 0.012, surface: 'render', colour: 0xb7b4ac, storeys: [1, 2, 3] },
    crown: { kind: 'parapet', high: 0.68, out: 0.07 },
  },
  roof: { kind: 'flat', surface: 'felt', colour: 0x948f85 },
  fronts: [
    ...[
      [58.5, 6.5],
      [56.9, 12.5], // against FB
      [95.9, 0],
      [98.7, 6.2],
      [98, 34.6],
      [95.2, 41], // the blind ends seen from 8. Cadde
      [59.8, 45.5], // the west wing projects into the car park
    ].map(near => ({ near, windows: null })),
    ...[
      [63.2, 43.6],
      [67.4, 41.7],
      [83, 43.5],
      [88.8, 45.7],
      [83.6, 14.7],
      [83.6, 25.7],
    ].map(near => ({
      near,
      margin: 0.7,
      windows: CASEMENT,
    })),
    { near: [77.3, 45.7], windows: SLOT },
    { near: [90, 9.7], windows: { ...SLOT, every: 6.1, width: 0.85, panes: [1, 2] } },
    { near: [89, 30.5], windows: CASEMENT },
    {
      near: [55.2, 24.4],
      // The recessed west front reads cooler than the cream ends on 8. Cadde (south-middle 28, 53 and 63).
      wall: { surface: 'render', colour: 0xc5cbd4, wear: 0.08 },
      windows: { every: 4.65, width: 0.67, gap: 0.43, sill: 0.48, head: 3.07, under: SPANDREL, over: SPANDREL },
      base: { high: street + 0.21, out: 0.04, surface: 'stone', colour: 0x908b81 },
    },
  ],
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
          middle1: {
            ...studios.paintingStudio('stillLife', 'ochre'),
            doors: [...TO_SPINE, { ...EXIT, at: [82.7, 12.1], name: 'north escape' }],
          },
          // The room already puts a casing over the metal jamb here.
          middle2: {
            ...studios.paintingStudio('figure', 'charcoal'),
            doors: [...TO_SPINE, { ...EXIT, look: { ...EXIT.look, case: { trim: 0 } }, at: [82.7, 28.3], name: 'south escape' }],
          },
          south1: seminar,
          south2: { use: 'computerRoom' },
          south3: { use: 'computerRoom' },
          hall: {
            doors: [
              {
                at: [55.2, 24.4],
                glazed: {
                  wide: 7,
                  high: 3,
                  across: 7,
                  up: [1.18, 1.12, 0.7],
                  frame: DOOR_FRAME,
                  coat: GLASS,
                  doors: [0.21, 0.36, 0.5, 0.64, 0.79],
                },
                wide: 1,
                high: 2.3,
                leaves: 1,
                look: { color: DOOR_FRAME, panes: [1, 2], bar: 0.077, coat: GLASS, closer: true },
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
        { signs: {} },
      ),
    },
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          ...OFFICES,
          northWest: studios.assignment(DISPLAY, 'layout'),
          southWest: studios.assignment(CLEARED, 'line'),
          north1: { use: 'sculptureStudio' },
          north2: studios.assignment(DRAWING, 'colour'),
          middle1: studios.paintingStudio('fields', 'slate'),
          middle2: studios.paintingStudio('sketch', 'linen'),
          south1: seminar,
          south2: studios.assignment(DRAWING, 'landscape'),
          south3: { use: 'printShop' },
          hall: { things: [{ thing: 'hungScreen', places: [[60, 24, Math.PI / 2]] }] },
        },
        { signs: { middle1: 'FA-118', middle2: 'FA-122' } },
      ),
    },
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          ...OFFICES,
          northWest: studios.assignment(DRAWING, 'line'),
          southWest: studios.paintingStudio('land', 'ochre'),
          north1: studios.paintingStudio('stillLife', 'slate'),
          north2: seminar,
          middle1: studios.assignment(DISPLAY, 'site'),
          middle2: { use: 'computerRoom' },
          south1: seminar,
          south2: studios.assignment(DRAWING, 'layout'),
          south3: { use: 'photoStudio' },
          hall: { things: [{ thing: 'paddedBench', places: [[60, 19.2, 0]] }] },
        },
        { signs: { middle2: 'FA-213', northWest: 'FA-214', southWest: 'FA-217', middle1: 'FA-220' } },
      ),
    },
    {
      height: 3.7,
      rooms: roomsTold(
        WALLS,
        {
          ...OFFICES,
          northWest: studios.paintingStudio('figure', 'linen'),
          southWest: studios.paintingStudio('fields', 'charcoal'),
          north1: studios.assignment(DRAWING, 'mass'),
          north2: studios.assignment(DRAWING, 'section'),
          middle1: studios.paintingStudio('land', 'linen'),
          middle2: studios.assignment(DRAWING, 'landscape'),
          south1: office,
          south2: { use: 'classroom', towards: '+x', floor: TERRAZZO },
          south3: studios.assignment(CLEARED, 'site'),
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
        { signs: { south2: 'FA-313', northWest: 'FA-314', southWest: 'FA-317' } },
      ),
    },
  ],
};

// The bottom of the seven shallow steps meets the path crossing from FD.
const WEST_WALK = -1.5,
  paving = {
    y: street,
    band: 0.18,
    slab: { surface: 'flags', colour: 0xd3cfc6, wear: 0.17 },
    strip: { surface: 'flags', colour: 0xa38c83, wear: 0.23 },
  },
  plum = { leaf: [0x532328, 0x401d20, 0x652e37, 0x39181c], long: 0.135, full: 0.57, mottled: 0.2 };

/** The west approach, south-middle 28 and 63. */
export const around = {
  services: { pipes: 13, boxes: 0.04, seed: 13 },
  aprons: [
    {
      outline: [
        [52.4, 20.2],
        [55.2, 20.2],
        [55.2, 28.6],
        [52.4, 28.6],
      ],
      y: 0,
      surface: 'granite',
      colour: 0xb4bccb,
    },
    {
      outline: [
        [40.8, 23.8],
        [42.3, 23.8],
        [42.3, 27.8],
        [40.8, 27.8],
      ],
      y: WEST_WALK,
      surface: 'setts',
      colour: 0xaaa498,
    },
    ...bandedPaving({ ...paving, at: [45.24, 15.1], bays: [2, 6], bay: [2.49, 3.1] }).aprons,
    ...bandedPaving({ ...paving, at: [50.4, 28.6], bays: [2, 2], bay: [2.31, 3.1] }).aprons,
    {
      outline: [
        [52.32, 31.24],
        [53.48, 31.24],
        [53.48, 32.42],
        [52.32, 32.42],
      ],
      y: street,
      surface: 'soil',
      colour: 0x544235,
    },
  ],
  flights: [
    // The map path ends at x 43.54. Keep that point nearer the foot so the way in takes the lower level.
    {
      from: [42.3, 25.8],
      to: [45.24, 25.8],
      y0: WEST_WALK,
      y1: street,
      width: 4,
      steps: 7,
      cheeks: { width: 0.18, rise: 0.09, surface: 'granite', colour: 0xc8cad1 },
      surface: 'granite',
      colour: 0xc8cad1,
      rail: { at: [0, 1], colour: GREEN, bars: 1 },
    },
    {
      from: [50.4, 24.4],
      to: [52.4, 24.4],
      y0: street,
      y1: 0,
      width: 8.4,
      steps: 5,
      surface: 'granite',
      colour: 0xe2e8f4,
      treadColour: 0xd9deec,
      rail: { at: [0.5], colour: 0x5c7067, bars: 1, thick: 0.052 },
    },
  ],
  things: [
    {
      thing: 'doorCanopy',
      wide: 9,
      deep: 3.4,
      high: 3.16,
      thick: 0.48,
      of: 'iron',
      color: 0x585854,
      metal: 0x82848a,
      panels: 9,
      under: 0x978e72,
      soffit: 'slats',
      slatPitch: 0.48,
      posts: 0,
      lamps: 0,
      places: [[55.2, 24.4, -Math.PI / 2]],
    },
    {
      thing: 'deskPhone',
      wall: true,
      wide: 0.32,
      color: 0x78756e,
      key: 0x343331,
      y: street + 1.3,
      places: [[55.2, 31.1, -Math.PI / 2]],
    },
    {
      thing: 'leafTree',
      y: street,
      seed: 28,
      high: 5.6,
      thick: 0.27,
      boughs: 13,
      clear: 0.19,
      reach: 1.08,
      trunk: { bends: 0.48, towards: -1.55, lean: 0.13 },
      limbs: { bends: 0.92, forks: 2, rise: 0.22 },
      roots: 0,
      leaves: { ...plum, on: 'limbs.tips', wide: 1.35, high: 1.03 },
      crown: { ...plum, wide: 1.58 },
      places: [[52.9, 31.83, 0]],
    },
    {
      thing: 'slattedBench',
      y: street,
      wood: 0x693e22,
      stone: 0x918875,
      places: [
        [51.65, 30.4, -Math.PI / 2],
        [51.65, 32.42, -Math.PI / 2],
      ],
    },
    {
      thing: 'wheeledBin',
      y: street,
      wide: 0.49,
      deep: 0.47,
      high: 0.72,
      bin: { wheels: false, lid: false, color: 0x35372e },
      places: [
        [53.35, 29.2, -Math.PI / 2],
        [53.9, 32.4, -Math.PI / 2],
      ],
    },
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
  'nine room numbers and the uses of seven (2020 room directory)',
  'five broad pale steps with a green rail in the middle, a landing, a row of dark-framed glass doors 7 m wide under a flat canopy of grey metal; paired window strips, a yard of white slabs with brown bands, two benches under a dark red tree',
  'two doors on the east for need only (map)',
  'blank east ends with floor joints and a narrow coping, three lights to a frame on the car park side',
];
/** What no source shows and is made up here. */
export const guessed = [
  'the walls, locations and fittings within, including the uses of FA-118 and FA-122',
  'the windows of the north wall, exact positions in the recesses and the roof behind the parapet',
  'the species of the tree and the sizes of the benches',
];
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
