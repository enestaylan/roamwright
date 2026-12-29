/**
 * Engineering, EB, with the Mithat Çoruh lecture hall (the western wing of OpenStreetMap way 195602068; map data © OpenStreetMap contributors, ODbL), in the frame of
 * rectorate-ea.js, whose cellar its upper storey meets. Known: outline, the door on the west with its porch, the hall, EB-101 to EB-204. Guessed: inner walls, 240 seats.
 *
 * @module
 */
import { storeyRooms } from 'roamwright/geometry/premises/storey-pattern.js';
import { lounge, porterDesk, studyTables } from 'roamwright/geometry/rooms/furniture-groups.js';
import { DRESSED, board, hose, picture, posters, pots, seats, standing } from '../dress.js';
import { forUse } from '../house-uses.js';
import { ENGINEERING, STUDIES } from '../notices.js';

const TRAVERTINE = 0xe0d6be,
  OAK = 0x8a5c36,
  EAST = Math.PI / 2, // what looks east
  WEST = -EAST,
  NORTH = Math.PI,
  RED = 0x7a2a26,
  GREEN = 0x3f5a48,
  BROWN = 0x3d2a20,
  CREEPER = [0x46642f, 0x54753a, 0x3a5529, 0x4b6d33, 0x5f7f3c, 0x3f5c2b, 0x4f6f36, 0x66763a]; // of May

// what is kept of forty years, on shelves back to back
const ARCHIVE = [
  {
    thing: 'steelShelves',
    wide: 2,
    places: [-46.6, -43.9, -41.2].flatMap(z =>
      [-61.8, -59.7, -57.6, -55.5].flatMap(x => [
        [x, z + 0.26, 0],
        [x, z - 0.26, Math.PI],
      ]),
    ),
  },
];
// The ways along the rooms: a foot of oak-brown paint where bags rub, and stone trodden dull.
const way = {
  floor: { surface: 'stone', colour: 0xa79a83, wear: 0.34 },
  wall: {
    surface: 'paint',
    colour: 0xe5dcc8,
    wear: 0.16,
    dado: { high: 1.1, surface: 'paint', colour: 0x9a8468 },
    skirting: { colour: 0x5d4a3a, surface: 'wood' },
  },
  ceiling: { high: 3.3 },
};

// Six rooms on both sides of an aisle: 01 to 04 of 110 square metres for 75, as the university's lecture halls are, and two small ones at the end, whose use
// each storey tells (`storeyRooms`).
const side = (numbers, uses = ['classroom', 'classroom']) => ({
  cut: 'z',
  at: [0.4, 8.4],
  parts: numbers.map((number, i) => ({
    name: `room${number}`,
    use: uses[i],
    doors: [{ to: 'aisle', along: 0.2, sign: `EB-{floor}0${number}` }],
  })),
});
const LOCKERS = { thing: 'lockers', tiers: 3, ajar: 0.06, doors: [0x7a2a26, 0xb9b4a8, 0x8f8a7e] },
  // between the doors of the lecture rooms
  AISLE = [
    board(ENGINEERING, [-50.89, 3.7, EAST]),
    board(ENGINEERING, [-48.51, 13, WEST]),
    seats([-50.66, -3.8, EAST], [-48.74, 4.6, WEST], [-50.66, 13.4, EAST]),
    picture([-48.51, -4.4, WEST], [-50.89, 15.4, EAST]),
    pots([-50.5, 18.6], [-48.9, 18.6]),
    posters(STUDIES, [-50.89, -5.6, EAST], [-50.89, -4.4, EAST], [-50.89, -3.2, EAST], [-50.89, 10, EAST], [-50.89, 11.2, EAST]),
    posters(STUDIES, [-48.51, -3.2, WEST], [-48.51, -2, WEST], [-48.51, 4, WEST], [-48.51, 5.2, WEST]),
    { ...LOCKERS, across: 5, places: [[-50.89, 0.9, EAST]] },
    {
      ...LOCKERS,
      across: 6,
      places: [
        [-48.51, 8, WEST],
        [-48.51, 16.4, WEST],
      ],
    },
    {
      thing: 'extinguisher',
      y: 0.45,
      places: [
        [-48.56, 0.9, WEST],
        [-50.84, 5.7, EAST],
      ],
    },
    { thing: 'radiator', places: [[-49.85, 19, NORTH]] },
    { thing: 'wallClock', wide: 0.42, y: 2.5, places: [[-49.85, 19.02, NORTH]] },
    { thing: 'dayPack', color: 0x7a5a2c, places: [[-50.6, -2.7, 1.8]] },
  ],
  CORRIDOR = [
    board(ENGINEERING, [-58, -7.71, Math.PI], [-41.4, -7.71, Math.PI]),
    hose([-53.9, -7.71, Math.PI]),
    seats([-55.7, -7.94, Math.PI], [-44.6, -7.94, Math.PI]),
    picture([-38.8, -7.63, Math.PI], [-37.4, -7.63, Math.PI]),
    { thing: 'sortingBins', places: [[-35.6, -7.94, Math.PI]] },
    pots([-59.1, -9.4], [-33.8, -8.2]),
    // over against them, what the last year's students have made
    posters(
      STUDIES,
      [-50.9, -10.2, 0],
      [-49.7, -10.2, 0],
      [-48.5, -10.2, 0],
      [-40.4, -10.2, 0],
      [-39.2, -10.2, 0],
      [-38, -10.2, 0],
      [-52.6, -9.82, 0],
    ),
    { ...LOCKERS, across: 7, places: [[-35.7, -10.2, 0]] },
    {
      thing: 'extinguisher',
      y: 0.45,
      places: [
        [-47.55, -10.15, 0],
        [-52.1, -7.75, NORTH],
      ],
    },
    { thing: 'alarmBox', places: [[-47.55, -10.2, 0]] },
    { thing: 'wallClock', wide: 0.42, y: 2.55, places: [[-47.7, -7.7, NORTH]] },
    { thing: 'firstAidCase', places: [[-52.8, -7.7, NORTH]] },
    { thing: 'radiator', places: [[-55.8, -9.82, 0]] },
    { thing: 'laptop', y: 0.46, places: [[-55.2, -7.98, Math.PI]] },
    { thing: 'dayPack', color: 0x2d4a63, places: [[-56.6, -8.1, 1.2]] },
    { thing: 'paperCup', places: [[-43.6, -8.05, 0.4]] },
  ],
  CLASSES = {
    cut: 'z',
    at: [-7.6],
    parts: [
      { name: 'corridor', ...way },
      {
        cut: 'x',
        at: [-51, -48.4],
        parts: [
          side([1, 3, 5]),
          {
            name: 'aisle',
            ...way,
            sides: { corridor: 'open' },
            things: AISLE,
          },
          side([2, 4, 6]),
        ],
      },
    ],
  };

// Shown in the entrance: the lathe the first workshop had, showcases of what students built, their posters, screens hung with drawings.
const SHOWN = [
    { thing: 'turningLathe', places: [[-38.6, -17.4, Math.PI / 2]] },
    { thing: 'queueRail', places: [[-39.8, -17.4, Math.PI / 2]] },
    { thing: 'showcase', wide: 1.3, places: [[-52.06, -24.6, EAST], [-52.06, -28, EAST]] },
    ...[0.32, 0.9, 1.45].flatMap((y, i) => [
      { thing: ['wheeledRobot', 'circuitBoard', 'multicopter'][i], y, ...[{ wide: 0.3, deep: 0.36, mast: 0.2 }, { wide: 0.26 }, { wide: 0.36 }][i], places: [[-52.06, -24.4, 1.9]] }, // prettier-ignore
      { thing: ['circuitBoard', 'wonCup', 'openBook'][i], y, places: [[-52.06, -28.1 + 0.15 * i, 1.4]] },
    ]),
    posters(STUDIES, [-60.5, -23.72, 0], [-54.4, -23.72, 0], [-53.2, -23.72, 0], [-55.6, -16.28, NORTH], [-54.4, -16.28, NORTH]),
    { thing: 'displayScreen', leaves: 4, places: [[-43.4, -17.4, EAST]] },
    posters(STUDIES, [-43.9, -10.41, NORTH], [-42.7, -10.41, NORTH], [-41.5, -10.41, NORTH], [-40.3, -10.41, NORTH]),
    { ...LOCKERS, across: 8, places: [[-37.2, -10.41, NORTH]] },
    { thing: 'drinksCabinet', wide: 0.8, places: [[-50.84, -11.4, EAST], [-50.84, -14.9, EAST]] },
    { thing: 'coolingBox', y: 2.5, places: [[-33.48, -13, WEST]] },
    { thing: 'extinguisher', y: 0.45, places: [[-50.4, -28.85, 0], [-61.4, -23.67, 0]] },
    { thing: 'hoseCabinet', y: 0.1, places: [[-48.4, -10.49, NORTH]] },
    { thing: 'wallBanner', wide: 1.1, long: 2, cloth: 0x7a2a26, y: 3.1, places: [[-44.9, -28.9, 0]] },
    { thing: 'dayPack', color: 0x3d5a46, places: [[-47.9, -25.2, 0.6]] },
    { thing: 'laptop', y: 0.76, places: [[-48.7, -26.5, 0.2], [-45.4, -12.9, 2.9]] },
    { thing: 'paperCup', y: 0.76, places: [[-48.2, -26.2, 0], [-49.3, -14.2, 0]] },
  ], // prettier-ignore
  BEFORE_HALL = [
    posters(STUDIES, [-52.1, -50.4, EAST], [-52.1, -49.1, EAST], [-52.1, -38.9, EAST], [-52.1, -36.8, EAST], [-52.1, -35.6, EAST]),
    posters(STUDIES, [-44.11, -54.2, WEST], [-44.11, -53, WEST], [-44.11, -48.8, WEST], [-44.11, -47.6, WEST], [-44.11, -37.8, WEST]),
    { thing: 'wallBanner', wide: 1.2, long: 2, cloth: 0x24507a, y: 3.1, places: [[-52.1, -55, EAST]] },
    { thing: 'displayScreen', leaves: 3, places: [[-47.4, -38.6, 0.2]] },
    { thing: 'extinguisher', y: 0.45, places: [[-52.05, -59.8, EAST]] },
    { thing: 'exitSign', y: 2.45, places: [[-52.1, -58, EAST]] },
    { thing: 'wallClock', wide: 0.5, y: 2.6, places: [[-44.11, -46.2, WEST]] },
    { thing: 'sortingBins', places: [[-44.4, -58.6, WEST]] },
    { thing: 'drinksCabinet', wide: 0.8, places: [[-44.5, -40.6, WEST]] },
  ]; // prettier-ignore

/** Lecture rooms along a broad corridor, and a hall of rising rows at the end. */
export default {
  name: 'Mühendislik (EB)',
  at: [85, -228.2],
  y: -17.3,
  turn: -Math.PI / 6,
  outline: [
    [-33, -27.6],
    [-33, -61.2],
    [-52.2, -61.2],
    [-55.7, -66.1],
    [-66.3, -66.1],
    [-70.6, -61.4],
    [-70.6, -51.4],
    [-65.5, -47.4],
    [-65, -29],
    [-52.8, -29],
    [-52.8, -24.2],
    [-61.7, -24.2],
    [-64.2, -26.8],
    [-69.9, -26.7],
    [-72.8, -24.4],
    [-72.8, -16.2],
    [-70.7, -13.1],
    [-64.4, -13.1],
    [-61.7, -15.8],
    [-51.7, -15.8],
    [-51.7, -10.3],
    [-59.9, -10.3],
    [-59.9, -4.8],
    [-66, -4.8],
    [-66, 14.6],
    [-60.5, 14.6],
    [-60.5, 19.5],
    [-36.2, 19.5],
    [-36.2, 14.8],
    [-33, 14.8],
  ],
  style: {
    ...DRESSED,
    called: { ...DRESSED.called, electronicsLab: 'Devre Laboratuvarı' },
    floor: { surface: 'stone', colour: 0xb0a288, wear: 0.24 },
    wall: { surface: 'paint', colour: 0xe4dbc7, wear: 0.12, skirting: { colour: 0x5d4a3a, surface: 'wood' } },
    ceiling: { surface: 'panel', colour: 0xe2ddd0, high: 3.4 },
    door: { color: 0x6b4630 },
  },
  storeys: [
    {
      height: 5.1,
      rooms: {
        cut: 'z',
        at: [-29, -10.3],
        parts: [
          {
            cut: 'x',
            at: [-52.2, -44],
            parts: [
              {
                cut: 'z',
                at: [-49.7, -37.6],
                parts: [
                  {
                    name: 'mithatCoruh',
                    hall: { foot: [-61, -63.9], yaw: Math.PI, wide: 14.4, deep: 0.88, stage: { wide: 10.4 }, seats: 240 },
                    wall: { surface: 'wood', colour: 0x8a5c36 },
                    floor: { surface: 'cloth', colour: 0x5b1f22, wear: 0.14 },
                    serves: 'lectureRoom',
                    doors: [{ to: 'foyer', at: [-52.2, -58], wide: 1.8, high: 2.3, leaves: 2, sign: 'Mithat Çoruh Amfisi' }],
                  },
                  // behind its last row
                  { name: 'studio', use: 'electronicsLab', doors: [{ to: 'foyer', at: [-52.2, -44], sign: 'EB-005' }] },
                  { name: 'seminar', use: 'seminarRoom', doors: [{ to: 'foyer', at: [-52.2, -31.2], sign: 'EB-006' }] },
                ],
              },
              {
                name: 'foyer',
                floor: { surface: 'granite', colour: 0x77706a, wear: 0.22 },
                wall: { surface: 'paint', colour: 0xe4dbc7, wear: 0.1, dado: { high: 2.2, surface: 'wood', colour: OAK } },
                things: [
                  {
                    thing: 'paddedBench',
                    places: [
                      [-44.6, -52.6, -Math.PI / 2],
                      [-44.6, -36.4, -Math.PI / 2],
                      [-51.6, -52, Math.PI / 2],
                    ],
                  },
                  {
                    thing: 'highTable',
                    wide: 0.7,
                    places: [
                      [-49.4, -49.4],
                      [-47, -46.4],
                      [-49.6, -43.6],
                    ],
                  },
                  {
                    thing: 'cup',
                    y: 1.08,
                    places: [
                      [-49.3, -49.3],
                      [-46.9, -46.6],
                      [-49.5, -43.5],
                    ],
                  },
                  { thing: 'hungScreen', wide: 1.1, places: [[-50.4, -36.6, Math.PI / 2]] }, // posters of the last conference
                  { thing: 'pegRail', wide: 2.4, y: 1.65, places: [[-52.09, -47.4, Math.PI / 2]] },
                  board(ENGINEERING, [-52.09, -41, Math.PI / 2]),
                  hose([-52.09, -34.4, Math.PI / 2]),
                  ...lounge(RED, [-48.8, -31.6]),
                  pots([-51.7, -60.6], [-44.5, -29.6], [-44.5, -60.6]),
                  ...BEFORE_HALL,
                ],
              },
              {
                cut: 'z',
                at: [-50, -39],
                parts: [
                  { name: 'washroom', ...forUse('washroom'), doors: ['foyer'] },
                  { name: 'speakers', use: 'meetingRoom', doors: ['foyer'] },
                  { name: 'office', use: 'office', doors: ['foyer'] },
                ],
              },
            ],
          },
          {
            name: 'entrance',
            floor: { surface: 'granite', colour: 0x77706a, wear: 0.24 },
            wall: { surface: 'paint', colour: 0xe4dbc7, wear: 0.12, dado: { high: 1.3, surface: 'stone', colour: 0xcbbd9f } },
            doors: [
              {
                at: [-72.8, -20.3],
                glazed: { wide: 4.6, high: 3.1, across: [0.95, 2.7, 0.95], up: [2.6, 0.5], frame: BROWN },
                ...{ wide: 2.6, high: 2.55, leaves: 2, look: { color: BROWN, panes: true }, name: 'main' },
              },
              { to: 'foyer', wide: 3.6, high: 3, kind: 'open' },
              { to: 'corridor', at: [-46, -10.3], wide: 2.4, high: 2.6, kind: 'open' },
            ],
            things: [
              { thing: 'doormat', wide: 2.6, deep: 1.7, places: [[-71.6, -20.3, Math.PI / 2]] },
              board(ENGINEERING, [-57.25, -23.73, 0], [-58.4, -16.27, Math.PI]),
              ...porterDesk([-62.6, -17.2, Math.PI], { color: OAK }),
              ...lounge(GREEN, [-66.6, -24.6], [-37.4, -14.2]),
              ...studyTables(RED, [-48.6, -26.4], [-45, -24.4]),
              ...studyTables(GREEN, [-49, -14.4], [-45.4, -12.8]),
              standing(ENGINEERING, [-55, -20.6, Math.PI / 2]),
              // what the first year has built, on plinths
              {
                thing: 'plinth',
                wide: 0.6,
                high: 0.9,
                places: [
                  [-41.4, -21.2, 0],
                  [-39.4, -21.2, 0],
                ],
              },
              { thing: 'wheeledRobot', y: 0.9, places: [[-41.4, -21.2, 0.6]] },
              { thing: 'circuitBoard', y: 0.9, wide: 0.3, places: [[-39.4, -21.2, 0.3]] },
              {
                thing: 'instrumentCabinet',
                places: [
                  [-33.4, -17, -Math.PI / 2],
                  [-33.4, -15.6, -Math.PI / 2],
                ],
              },
              ...SHOWN,
              seats([-55, -24.0 + 0.14, 0]),
              { thing: 'wallClock', wide: 0.5, y: 2.6, places: [[-60.6, -23.74, 0]] },
              { thing: 'sortingBins', places: [[-52.9, -16.6, Math.PI]] },
              { thing: 'wetFloorSign', places: [[-68.8, -18.6, 0.7]] },
              pots([-71.9, -23.7], [-71.8, -16.9], [-34, -10.9], [-34, -24]),
            ],
          },
          storeyRooms(
            CLASSES,
            {
              corridor: { things: [...CORRIDOR, { thing: 'drinksCabinet', wide: 0.8, places: [[-52.6, -8, Math.PI]] }] },
              room5: { use: 'electronicsLab' },
              room6: { use: 'seminarRoom' },
            },
            { words: { floor: 1 } },
          ),
        ],
      },
      stairs: [{ area: [-41, -28.4, -34, -24.8], up: '+x', turns: 1, wide: 1.6 }],
    },
    {
      height: 4.4,
      rooms: {
        cut: 'z',
        at: [-29, -10.3],
        parts: [
          {
            cut: 'x',
            at: [-52.2, -44],
            parts: [
              {
                cut: 'z',
                at: [-49.7, -37.6],
                parts: [
                  { name: 'hallVoid', over: 'mithatCoruh' },
                  { name: 'archive', ...forUse('store'), things: ARCHIVE, doors: [{ to: 'balcony', at: [-52.2, -44] }] },
                  { name: 'research', use: 'computerRoom', doors: [{ to: 'balcony', at: [-52.2, -31.2], sign: 'EB-106' }] },
                ],
              },
              {
                name: 'balcony',
                ...way,
                things: [
                  board(ENGINEERING, [-52.09, -36, Math.PI / 2]),
                  posters(
                    STUDIES,
                    [-52.1, -40.6, EAST],
                    [-52.1, -39.4, EAST],
                    [-52.1, -38.2, EAST],
                    [-52.1, -47, EAST],
                    [-52.1, -45.8, EAST],
                  ),
                  { ...LOCKERS, across: 5, places: [[-52.1, -33.4, EAST]] },
                  { thing: 'extinguisher', y: 0.45, places: [[-52.05, -42.4, EAST]] },
                  { thing: 'drinksCabinet', wide: 0.8, places: [[-51.7, -48.7, EAST]] },
                ],
                doors: [{ to: 'landing', wide: 2.4, high: 2.6, kind: 'open' }],
                use: 'waitingRoom',
              },
              { cut: 'z', into: 5, part: { name: 'office', use: 'office', doors: ['balcony'] } },
            ],
          },
          {
            cut: 'x',
            at: [-52.2],
            parts: [
              { name: 'reading', use: 'computerRoom', doors: ['landing'] },
              {
                name: 'landing',
                ...way,
                things: [
                  ...lounge(GREEN, [-40, -14.4], [-46, -13.6]),
                  board(ENGINEERING, [-36.6, -28.89, 0]),
                  standing(ENGINEERING, [-48.4, -20, Math.PI / 2]),
                  seats([-33.4, -14.6, -Math.PI / 2]),
                  posters(STUDIES, ...[-27.4, -20.9, -19.7, -18.5, -17.3].map(z => [-52.1, z, EAST]), [-51.22, -14.6, EAST]),
                  { thing: 'uprightMill', places: [[-38.6, -21.4, -0.5]] },
                  {
                    thing: 'glassCase',
                    places: [
                      [-41.6, -22.4, 0],
                      [-43.4, -22.4, 0],
                    ],
                  },
                  { thing: 'circuitBoard', y: 0.97, wide: 0.24, places: [[-41.6, -22.4, 0.3]] },
                  { thing: 'multicopter', y: 0.97, wide: 0.42, places: [[-43.4, -22.4, 0.5]] },
                  ...studyTables(RED, [-44.2, -25.8], [-37.4, -17.4]),
                  { thing: 'drinksCabinet', wide: 0.8, places: [[-51.7, -25, EAST]] },
                  { thing: 'radiator', places: [[-33.48, -24.9, WEST]] },
                  { thing: 'wallClock', wide: 0.5, y: 2.6, places: [[-40.2, -10.41, NORTH]] },
                  { thing: 'sortingBins', places: [[-43.6, -10.7, Math.PI]] },
                  pots([-33.8, -28.2], [-51.4, -11], [-33.8, -11]),
                ],
                doors: [
                  { at: [-33, -20], wide: 1.8, leaves: 2, name: 'toEA' },
                  { to: 'corridor', wide: 2.4, high: 2.6, kind: 'open' },
                ],
              },
            ],
          },
          storeyRooms(
            CLASSES,
            {
              corridor: { things: [...CORRIDOR, { thing: 'instrumentCabinet', places: [[-52.6, -7.88, Math.PI], [-47.4, -7.88, Math.PI]] }] }, // prettier-ignore
              room5: { use: 'computerRoom' },
              room6: { use: 'electronicsLab' },
            },
            { words: { floor: 2 } },
          ),
        ],
      },
    },
  ],
  front: {
    wall: { surface: 'stone', colour: TRAVERTINE, wear: 0.16 },
    base: { high: 0.55, out: 0.04, surface: 'stone', colour: 0xb9ae96 },
    thick: 0.45,
    windows: { every: 3.4, width: 0.9, sill: 1, head: 2.6, sunk: 0.25, frame: BROWN },
    crown: { kind: 'parapet', high: 0.9, surface: 'stone', colour: TRAVERTINE },
  },
  fronts: [
    [-61, -66.1],
    [-70.6, -56],
    [-65.3, -38],
    [-68.4, -64],
    [-54, -63.6],
    [-68, -49.4],
    [-59, -29],
  ].map(near => ({ near, windows: null })), // the hall is blind
};

/** What stands before its door, in the plan's frame. */
export const around = {
  porches: [
    {
      outline: [
        [-81.9, -24.5],
        [-72.9, -24.3],
        [-72.9, -16.3],
        [-81.9, -16.3],
      ],
      under: 3.4,
      thick: 0.7,
      surface: 'concrete',
      colour: 0x5b4636,
      piers: {
        places: [
          [-81, -23.6],
          [-81, -17.2],
        ],
        size: [0.6, 0.6],
        surface: 'stone',
        colour: TRAVERTINE,
      },
    },
  ],
  flights: [{ from: [-76, -20.3], to: [-74.8, -20.3], y0: -0.6, y1: 0, width: 5, steps: 4, surface: 'stone', colour: 0xd5c6a8 }],
  services: { pipes: 26, boxes: 0.12, units: 3, hoods: 5, bare: [[-33, -6], [-72.8, -20], [-65.3, -38], [-70.6, -56]], seed: 4 }, // prettier-ignore
  things: [
    // Virginia creeper over the blind west side of the hall, thickest by the lawn
    ...[
      { wide: 17.6, high: 8.8, top: 0.92, y: -0.3, places: [[-65.28, -38.2, -1.544]] },
      { wide: 9.6, high: 10.2, top: 0.8, y: -1.7, places: [[-70.63, -56.4, -Math.PI / 2]] },
      { wide: 6, high: 8.6, top: 0.7, y: -1, places: [[-68.07, -49.38, -0.665]] },
      { wide: 4.6, high: 5.4, top: 0.2, y: -1.4, places: [[-68.47, -63.77, -2.31]] },
    ].map((row, seed) => ({ thing: 'climber', leaf: CREEPER, leafLong: 0.18, thick: 3, out: 0.2, seed, ...row })),
    { thing: 'wallName', text: 'EB', high: 0.46, color: 0xe8dfca, y: 3.52, places: [[-77.4, -24.45, Math.PI]] },
    { thing: 'plantBowl', y: -0.84, places: [[-75.5, -23.9, 0.4]] },
    { thing: 'sortingBins', y: -0.44, places: [[-73.3, -17, -Math.PI / 2]] },
    { thing: 'noticeBoard', y: 1, wide: 1.1, places: [[-72.84, -23.7, -Math.PI / 2]] },
    {
      thing: 'wallGlobe',
      y: 2.3,
      places: [
        [-72.9, -22.3, -Math.PI / 2],
        [-72.9, -18.3, -Math.PI / 2],
      ],
    },
  ],
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'street', eye: [-98, 1.7, -28], look: [-72, 4, -18] },
  { name: 'door', eye: [-79, 1.7, -20.3], look: [-72, 1.6, -20.3] },
  { name: 'foyer', eye: [-68, 1.7, -22], look: [-54, 1.6, -18] },
  { name: 'hall', eye: [-54.4, 5.1, -50.3], look: [-62, 1.2, -63], fov: 68 },
  { name: 'lobby', eye: [-51, 1.7, -30], look: [-47.6, 1.2, -56], fov: 68 },
  { name: 'corridor', eye: [-34.4, 1.7, -9.6], look: [-60, 1.4, -8.6] },
  { name: 'class', eye: [-64.6, 1.7, 1.5], look: [-53, 1.2, 7], fov: 68 },
  { name: 'laboratory', eye: [-52.4, 1.7, 9.6], look: [-64, 0.8, 17], fov: 68 },
  { name: 'computers', eye: [-52.4, 6.8, 9.6], look: [-64, 5.8, 17], fov: 68 },
  { name: 'landing', eye: [-34, 6.8, -12], look: [-50, 6, -24], fov: 68 },
];

/** Drawn after the map and pictures of the place, each with its year where one is told. */
export const known = [
  'outline (map)',
  'blind travertine under creeper, 10 to 12 m (street view 2014)',
  'the porch over the road, four beige marble steps, the brown glazed door of 2.6 m between side panels, two globe lamps, the stone bowl',
  'the Mithat Çoruh hall, rooms EB-101 to EB-204',
];
/** Nobody could look these up: mend them here when somebody has been there. */
export const guessed = [
  "floor at -17.3 m; its upper storey level with the rectorate's cellar",
  'the hall of 240 seats at the north end, blind, its stage to the north',
  'foyer, landing and classes',
  "everything seen from the hall's seats",
];
