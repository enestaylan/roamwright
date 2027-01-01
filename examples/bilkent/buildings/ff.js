/**
 * Art, design and architecture, FF (OpenStreetMap way 194749203; map data © OpenStreetMap contributors, ODbL). [0, 0] is the head of its inner corner's north side.
 * Known: outline, the two doors in the inner corner under the round loggia, the door on the east, the entrance hall (terrazzo, a porter's desk of wood, pale green
 * pillars, a red-orange stair, a wall of blue panels), corridors to the east and the south, a café beside it, the teaching directory. Room positions and seating are inferred.
 *
 * @module
 */
import { UPPER_COURT } from '../data/food-terrace.js';
import { HALL, HUNG, PLANS, ENTRANCE, LANDING, OPENING, EAST_WING, BLUE, STEEL, ROUGH, TERRAZZO } from '../data/ff-hall.js';
import { assignment, CLEARED, DISPLAY, DRAWING, paintingStudio } from '../data/drawing-studios.js';
import { roomsTold } from 'roamwright/geometry/premises/rooms-told.js';
import { roundLoggia } from 'roamwright/geometry/premises/round-loggia.js';
import { MEDIA_LAB, SCREENING, VIDEO } from '../data/ff-media.js';
import { terrace } from '../around/ff-terrace.js';
import { GLAZED_STUDIOS, PAIRED_DESKS, STUDIO_PASSAGE } from '../dress.js';
import {
  NORTH_AUDITORIUM,
  WEST_AUDITORIUM,
  SOUTH_AUDITORIUM,
  GALLERY,
  JURY_ROOM,
  LARGE_CLASS,
  GALLERY_CLASS,
  LARGE_LAB,
} from '../data/ff-teaching.js';

const RED = 0xd4512a,
  BEIGE = 0xbeb6a7,
  GREEN = 0x2f6b4a;

const BARE = { surface: 'concrete', colour: 0x9a978f };

const MAIN = {
    area: [3.2, 18.6, 8.4, 22],
    up: '+x',
    turns: 1,
    wide: 1.6,
    surface: 'granite',
    colour: 0x6a6a6c,
    rail: { colour: RED, hand: STEEL },
  },
  SOUTH = {
    area: [-3.9, 53.4, -0.3, 59.4],
    up: '+z',
    turns: 1,
    wide: 1.6,
    surface: 'granite',
    colour: 0x8b8880,
    rail: { colour: STEEL, hand: STEEL },
  },
  EAST = {
    area: [40.4, 17.4, 44, 23],
    up: '+z',
    turns: 1,
    wide: 1.6,
    surface: 'granite',
    colour: 0x8b8880,
    rail: { colour: STEEL, hand: STEEL },
  };

// The hall joins both wings. On the entrance floor and gallery it reaches south to the first teaching room.
const walls = ({ gallery = false, foyer = gallery } = {}) => ({
  cut: 'x',
  at: [-7.8],
  parts: [
    {
      cut: 'z',
      at: [29.8, 36, 38.8],
      parts: [
        { name: 'film', doors: [{ to: 'hall', at: [-7.8, 20.45], wide: 1.8, leaves: 2 }] },
        {
          cut: 'x',
          at: [-17.7],
          parts: [
            { name: 'store', doors: ['crossing'], use: 'supplyRoom' },
            { name: 'south1', doors: [{ to: 'corridorSouth', along: 0.3, wide: 1.1 }] },
          ],
        },
        { name: 'crossing', ...STUDIO_PASSAGE, sides: { corridorSouth: 'open' }, floor: TERRAZZO },
        {
          cut: 'x',
          at: [-21.5],
          parts: [
            { name: 'west', doors: [{ to: 'crossing', along: 0.7, wide: 1.1 }] },
            {
              cut: 'z',
              at: [51],
              parts: [
                { name: 'south2', doors: [{ to: 'corridorSouth', along: 0.3, wide: 1.6, leaves: 2 }] },
                { name: 'south3', doors: [{ to: 'corridorSouth', along: 0.3, wide: 1.1 }] },
              ],
            },
          ],
        },
      ],
    },
    {
      cut: 'z',
      at: [5.4],
      parts: [
        {
          cut: 'x',
          at: [14, 17.4, 30.7],
          parts: [
            { name: 'north1', doors: [{ to: 'hall', along: 0.5, wide: 1.6, leaves: 2 }] },
            { name: 'north2', doors: [{ to: 'corridorEast', along: 0.5, wide: 0.9 }] },
            { name: 'north3', doors: [{ to: 'corridorEast', along: 0.3, wide: 1.1 }] },
            { name: 'north4', doors: [{ to: 'corridorEast', along: 0.3, wide: 1.1 }] },
          ],
        },
        {
          ...(foyer ? { inset: EAST_WING } : { cut: 'z', at: [23.6] }),
          parts: [
            {
              cut: 'x',
              at: [9],
              parts: [
                gallery ? OPENING : { name: 'hall', floor: TERRAZZO },
                {
                  cut: 'z',
                  at: [8.4],
                  parts: [
                    { name: 'corridorEast', ...STUDIO_PASSAGE, sides: { hall: 'open' }, floor: TERRAZZO },
                    {
                      cut: 'x',
                      at: [16, 24, 32, 39.4],
                      parts: [
                        { name: 'cafe', use: 'cafe', floor: { surface: 'wood', colour: 0x8a6440 }, doors: ['corridorEast'] },
                        ...['studio1', 'studio2', 'studio3'].map(name => ({
                          name,
                          doors: [{ to: 'corridorEast', along: 0.5, wide: 1.6, leaves: 2 }],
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
                { name: 'corridorSouth', ...STUDIO_PASSAGE, sides: { hall: 'open' }, floor: TERRAZZO },
                {
                  cut: 'z',
                  at: [32, 40.2, 48.3],
                  parts: [
                    ...['east1', 'east2', 'east3'].map(name => ({ name, doors: [{ to: 'corridorSouth', along: 0.3, wide: 1.1 }] })),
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
    },
  ],
});
const WALLS = walls();
const STOREY = { height: 4.1, stairs: [MAIN, SOUTH, EAST] };

const WASHROOM = {
  use: 'washroom',
  floor: { surface: 'tile', colour: 0xa9aaa6 },
  wall: { surface: 'tile', colour: 0xe4e4e0, dado: null, skirting: null },
};
// Keep the way in before the desks and clear of the bench under the gallery.
const FOYER_DOOR = { to: 'hall', at: [0.2, 24.7], wide: 1.1 };
const CLASS = { ...PAIRED_DESKS, towards: '-z' },
  LAB = { use: 'computerRoom', towards: '-x' },
  office = { use: 'office', floor: { surface: 'wood', colour: 0x9a7650 } },
  seminar = { use: 'seminarRoom' };
// The road rises almost a storey above the entrance. Only the two upper floors look onto it.
// The gutter bottom sits 35 cm below the roof spring. The middle downpipe stands on the projecting pier.
const DOWNPIPE = { thing: 'drainpipe', color: 0xf2f2ee, y: 2.1, high: 9.86, spills: false },
  SOUTH_END = [-14.6, 64.3],
  STAIR_END = [-3, 60.5],
  PAIR = { at: [5.1, 8.6], group: 1, width: 1.58, panes: [2, 2], frame: STEEL };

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

const FLOOR = 17.9;

/** The shared court below the loggia, relative to the entrance hall, metres. */
export const street = UPPER_COURT - FLOOR;

/** The house as a plan. */
export default {
  name: 'Güzel Sanatlar, Tasarım ve Mimarlık Fakültesi (FF)',
  at: [-18.5, 343.6],
  y: FLOOR,
  turn: -0.0297,
  outline: OUTLINE,
  cellars: 1,
  style: {
    ...GLAZED_STUDIOS,
    things: { artSeed: 5 },
    floor: BARE,
    // white as everywhere in the house, and grey at the height of elbows, bags and rolled drawings
    wall: {
      ...{ surface: 'paint', colour: 0xe9e7df, wear: 0.25 },
      dado: { high: 1.05, colour: 0xc9c8c1, wear: 0.25, line: { colour: 0x8d8f8e } },
      ...{ skirting: { colour: 0x3d3e40 }, casing: { colour: 0x33475c } },
    },
    ceiling: ROUGH,
    door: { color: 0x33475c },
    rail: { high: 1, filled: true, colour: 0xe7e2dc, hand: 0xb48560 },
    lamps: { every: 3.4, power: 0.95 },
  },
  front: {
    wall: { surface: 'render', colour: BEIGE, wear: 0.08 },
    windows: { every: 3.1, width: 0.8, group: 2, gap: 0.25, sill: 0.8, head: 3, panes: [1, 2], frame: STEEL },
    // The lip of the render runs below the deck where it meets the wall.
    bands: { low: -0.045, high: -0.015, out: 0.012, surface: 'render', colour: 0xa49b8b, storeys: [1, 2] },
    base: { high: 0.6, out: 0.05, surface: 'stone', colour: 0x8a8175 },
    crown: { high: 0.5, out: 0.7, surface: 'metal', colour: 0x4b3b30, kind: 'eave' },
  },
  // red tiles, a hipped roof over each wing
  roof: {
    kind: 'pitched',
    slope: 0.3,
    eave: 0.7,
    surface: 'pantiles',
    colour: 0xa4553c,
    parts: 'wings',
    soffit: { surface: 'metal', colour: 0x281e1a },
    gutter: true,
  },
  fronts: [
    // The pale return above the entrance faces the darker render on the other wing.
    ...[
      [0, -5],
      [0, 3],
      [1.3, 10],
    ].map(near => ({ near, wall: { surface: 'render', colour: 0xf0eae4, wear: 0.08 } })),
    { near: [-3, 17.3], storeys: [1, 2], windows: null },
    { near: [-29.3, 40], storeys: [1], windows: null }, // blind panels to the hill
    // South-middle 117 looks north at the two ends, past the plain return between them.
    { near: SOUTH_END, windows: null, piers: { every: 6.85, width: 0.46, out: 0.12, ends: false, wear: 0.08 } },
    { near: SOUTH_END, storeys: [2], windows: { ...PAIR, sill: 0.98, head: 2.73 } },
    { near: SOUTH_END, storeys: [3], windows: { ...PAIR, sill: 1.23, head: 1.96, panes: [2, 1] } },
    { near: [-7.8, 62], windows: null },
    { near: STAIR_END, windows: null },
    {
      near: STAIR_END,
      storeys: [2, 3],
      windows: { at: [4.7], group: 1, width: 1.52, sill: 0.06, head: 3.92, panes: [2, 5], frame: STEEL },
    },
    { near: [0.6, 55], glazed: { across: 6, up: 2, frame: STEEL } }, // the tall strip of the south stair
  ],
  storeys: [
    {
      ...STOREY,
      rooms: roomsTold(
        WALLS,
        {
          north1: VIDEO,
          north2: MEDIA_LAB,
          north3: NORTH_AUDITORIUM,
          north4: { use: 'modelShop' },
          film: WEST_AUDITORIUM,
          cafe: { use: 'supplyRoom', floor: BARE },
          studio1: SCREENING,
          studio2: { use: 'printShop' },
          studio3: { use: 'pottery' },
          south1: { use: 'photoStudio' },
          south2: SOUTH_AUDITORIUM,
          south3: { use: 'supplyRoom' },
          west: { use: 'modelShop' },
          east1: { use: 'workshop' },
          east2: { use: 'modelShop' },
          east3: { use: 'supplyRoom' },
          hall: { ...HALL, things: [...HUNG, PLANS, { thing: 'lockers', places: [[1.7, 11.5, Math.PI / 2]], across: 12, tiers: 2 }] },
        },
        { signs: { north1: 'FFB-008', north2: 'FFB-007', north3: 'FF-B05', film: 'FF-B06', studio1: 'FF-B11', south2: 'FF-B22' } },
      ),
    },
    {
      ...STOREY,
      rooms: roomsTold(
        walls({ foyer: true }),
        {
          north1: GALLERY,
          north2: WASHROOM,
          north3: assignment(DRAWING, 'section'),
          north4: seminar,
          film: JURY_ROOM,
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
          studio1: assignment(DISPLAY, 'site'),
          studio2: assignment(DRAWING, 'mass'),
          studio3: { use: 'printShop' },
          south1: seminar,
          south2: assignment(DRAWING, 'landscape'),
          south3: office,
          west: assignment(CLEARED, 'layout'),
          east1: { ...office, towards: '-z', doors: [FOYER_DOOR] },
          east2: office,
          east3: seminar,
          eastStairs: { doors: [{ at: [46.6, 21], wide: 1.6, leaves: 2, look: { color: STEEL, panes: true }, name: 'east' }] },
          hall: ENTRANCE,
        },
        { signs: { film: 'FF-Z01', north3: 'FF-Z05', studio1: 'FF-Z07' } },
      ),
    },
    {
      ...STOREY,
      rooms: roomsTold(
        walls({ gallery: true }),
        {
          north1: assignment(DRAWING, 'colour'),
          north2: WASHROOM,
          north3: assignment(DRAWING, 'line'),
          north4: assignment(DRAWING, 'section'),
          film: LARGE_CLASS,
          cafe: { use: 'seminarRoom', floor: BARE },
          studio1: assignment(DRAWING, 'mass'),
          studio2: assignment(DRAWING, 'site'),
          studio3: { ...PAIRED_DESKS, towards: '-x' },
          south1: { use: 'photoStudio' },
          south2: assignment(DRAWING, 'landscape'),
          south3: office,
          west: assignment(DRAWING, 'layout'),
          east1: { ...GALLERY_CLASS, doors: [FOYER_DOOR] },
          east2: CLASS,
          east3: office,
          hall: LANDING,
        },
        {
          signs: {
            north1: 'FF-101',
            north3: 'FF-105',
            studio1: 'FF-106',
            studio2: 'FF-107',
            studio3: 'FF-110',
            east1: 'FF-111',
            film: 'FF-114',
            east2: 'FF-115',
          },
        },
      ),
    },
    {
      height: 4.1,
      rooms: roomsTold(
        WALLS,
        {
          north1: paintingStudio('stillLife', 'linen'),
          north2: WASHROOM,
          north3: paintingStudio('land', 'charcoal'),
          north4: assignment(DRAWING, 'section'),
          film: LARGE_LAB,
          cafe: { use: 'seminarRoom', floor: BARE },
          studio1: LAB,
          studio2: LAB,
          studio3: LAB,
          south1: seminar,
          south2: { use: 'gallery' },
          south3: office,
          west: assignment(DRAWING, 'site'),
          east1: { use: 'computerRoom', towards: '-z' },
          east2: CLASS,
          east3: CLASS,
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
        {
          signs: {
            cafe: 'FF-201',
            south1: 'FF-202',
            north1: 'FF-205',
            studio1: 'FF-207',
            studio2: 'FF-208',
            studio3: 'FF-211',
            east1: 'FF-212',
            east2: 'FF-213',
            film: 'FF-216',
            east3: 'FF-217',
          },
        },
      ),
    },
  ],
};

// The loggia is a quarter of a round in the inner corner of the two wings.
// Share the rise evenly over the sixteen risers. The columns and bench start on the same landings.
const riser = -street / 16,
  lower = -11 * riser,
  upper = -7 * riser,
  SETTS = { surface: 'setts', colour: 0x6e6a66 },
  PAVED = { surface: 'flags', colour: 0x8f8a82 },
  STEPS = { surface: 'granite', colour: 0xd5caca, treadColour: 0xb3a898, rail: { at: [0, 0.5, 1], colour: GREEN } },
  SLAB = { surface: 'render', colour: 0xc8c2b7 },
  COLUMN = { broad: 0.42, surface: 'paint', colour: 0xe6e2d8 };
const CORNER = { at: [1.3, 17.3], from: Math.PI, sweep: Math.PI / 2, house: OUTLINE },
  LID = { inner: 8.4, outer: 17.5, under: 11.7, thick: 0.5, ...SLAB, wear: 0.2 },
  terraceLevel = LID.under + LID.thick;
const loggia = roundLoggia(CORNER, {
  rings: [
    { outer: 8, y: 0, ...PAVED },
    { inner: 10.4, outer: 11.6, y: upper, ...SETTS },
    { inner: 13, outer: 17.8, y: lower, ...SETTS },
  ],
  steps: [
    { outer: 19.6, inner: 17.8, y0: street, y1: lower, steps: 5, share: [0.08, 0.94], ...STEPS, rail: { ...STEPS.rail, colour: 0x943d48 } },
    { outer: 13, inner: 11.6, y0: lower, y1: upper, steps: 4, share: [0.11, 1], ...STEPS },
    { outer: 10.4, inner: 8, y0: upper, y1: 0, steps: 7, ...STEPS },
  ],
  balcony: { inner: 8.6, outer: 11.9, y: 4.1, thick: 0.34, ...SLAB, rail: { colour: BEIGE, hand: BEIGE, high: 1, filled: true } },
  roof: LID,
  columns: [
    { radius: 16.7, shares: [0.12, 0.27, 0.42, 0.58, 0.73, 0.88], foot: lower, ...COLUMN },
    { radius: 11.3, shares: [0.16, 0.39, 0.61, 0.84], foot: upper, ...COLUMN },
  ],
});

// A continuous band on short piers, with daylight between the band and the edge of the slab.
const rim = roundLoggia(CORNER, {
  roof: { inner: LID.outer - 0.55, outer: LID.outer, under: terraceLevel + 0.56, thick: 1.12, ...SLAB },
  columns: [{ radius: LID.outer - 0.29, many: 12, foot: terraceLevel - 0.02, broad: 0.18, round: false, ...SLAB }],
});

/** What stands outside it: the round loggia with a balcony in its midst and a roof on tall thin columns, its three rings of steps, the steps of the east door. */
export const around = {
  ...loggia,
  porches: [...loggia.porches, ...rim.porches, ...terrace.porches],
  // Keep the automatic pipes off the loggia and the two ends with surveyed downpipes.
  services: { pipes: 13, boxes: 0.05, bare: [[1.3, 11], [-4, 17.3], SOUTH_END, [-7.8, 62], STAIR_END], seed: 3 }, // prettier-ignore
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
    { ...DOWNPIPE, reach: 0.55, places: [[-14.65, 64.42, 0]] },
    {
      ...DOWNPIPE,
      reach: 0.67,
      places: [
        [-8.22, 64.3, 0],
        [-1.91, 60.5, 0],
      ],
    },
    {
      thing: 'wallName',
      text: 'GÜZEL SANATLAR, TASARIM VE MİMARLIK FAKÜLTESİ',
      high: 0.3,
      y: 3.25,
      places: [[1.24, 11.35, -Math.PI / 2]], // in the middle of its wall, which it nearly fills
      of: 'glow',
      color: BLUE,
    },
    { thing: 'bench', places: [[-11.4, 13.4, 0]], y: lower },
    ...terrace.things,
  ],
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'loggia', eye: [-24, -0.9, -8], look: [-2, 4.6, 14] },
  { name: 'steps', eye: [-12.7, -0.5, 3.3], look: [-0.5, 2, 15.5] },
  { name: 'east', eye: [66, -0.7, 44], look: [40, 5, 14] },
  { name: 'south', eye: [18, 3.6, 82], look: [-6, 7, 56] },
  { name: 'hall', eye: [-5.1, 1.7, 19.3], look: [6, 1.6, 17.5] },
  { name: 'foyer', eye: [-3.1, 5.75, 28], look: [-3, 2.9, 18] },
  { name: 'balcony', eye: [0.2, 5.7, 7.6], look: [-9, 4.6, 14] },
  { name: 'coffee house', eye: [6.6, 1.6, 20.4], look: [13, 1.2, 14.6] },
  { name: 'terrace', eye: [25.4, 1.8, 30], look: [15, 1.2, 40] },
  { name: 'round roof', eye: [34, 1.4, 48], look: [20, 1.6, 34] },
  { name: 'video studio', eye: [4.03, -2.54, -0.65], look: [6.9, -2.5, -6.63] },
  { name: 'screening', eye: [20, -2.43, 14.23], look: [20, -2.17, 23] },
  { name: 'pottery', eye: [35.7, -2.4, 9.06], look: [35.4, -3.2, 18] },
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
  'the round loggia of tall thin columns with a ring of a balcony; five bent steps of dark andesite, a landing of setts, four more, then six or seven to the door; dark red rails on the lower steps, green above; a solid ring over a slit of light on the roof; black doors of glass in a row 6 m wide',
  'the exhibition foyer: pale stone with dark borders, wall globes and a curved gallery above the entrance; the adjoining hall: terrazzo, a porter’s desk of wood, pale green pillars, a red-orange stair, a wall of blue panels; corridors to the east and the south, a coffee house beside it; 26 teaching room numbers and their floors, the Media Archaeology Lab in FFB-007, and the two production studios in FFB-008 and FF-B11',
  'beige walls, upright pairs of windows, a dark eave under red tiles, blind panels and a tall strip of glass on the south',
];
/** What no source shows and is made up here. */
export const guessed = [
  'the partitions, seats and room positions, the uses of 201 and 202, and the rooms outside the directory',
  'the arrangement of the editing desks, and the workroom furniture beside the screening in FF-B11',
  'the length and width of the foyer and gallery, and which of the two entrances takes the tall glazing',
  'the door from the upper hall to the balcony',
  'how many columns, their height, the depth of the ring and the spacing of its short piers, lighting of the blue name after dark',
  'that the coffee house opens on the round roof on the south-east, and what stands under it',
];
