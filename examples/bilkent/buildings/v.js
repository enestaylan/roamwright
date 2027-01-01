/**
 * The lecture halls, V (OpenStreetMap way 194727778; map data © OpenStreetMap contributors, ODbL). [0, 0] is its north-west corner, x along its north wall.
 * Known: outline, the fronts to the street and to the platform, the two high halls with their boards and galleries, the lecture halls V-01 to V-04 alike.
 * Guessed: the other walls, which hall lies where, the upper rooms.
 *
 * The fronts, the platform, the stair's block and the bridge are measured in the six pictures of its architects (butunermimarlik.com.tr, 'Quadruple Lecture Hall'),
 * the breadth of the block and of the balcony on the satellite's picture of 2026.
 *
 * @module
 */
import { roomsTold } from 'roamwright/geometry/premises/rooms-told.js';
import { porterDesk } from 'roamwright/geometry/rooms/furniture-groups.js';
import { AUDIENCE, LECTURES } from '../dress.js';

const STONE = 0xc2b1a4,
  OAK = 0xc48e51,
  DARK = 0x2b2a28,
  STEEL = 0x6f6d6b,
  STOREY = 3.9; // metres: its first floor lies level with the third of MA, where the bridge comes from

// Travertine in level courses of half a metre, each slab of another shade.
const TRAVERTINE = { surface: 'travertinePanels', colour: STONE, wear: 0.25 };

const FLOOR = { surface: 'granite', colour: 0x959499, wear: 0.15 },
  WHITE = { surface: 'paint', colour: 0xebe9e3 };

const PANELS = { surface: 'wood', colour: OAK, wear: 0.1 };

// Horizontal shadow gaps across the oak facing, and the blue plate over the landing doors.
const HALL_WALL = {
  ...PANELS,
  joints: { every: 0.6, high: 0.012, colour: 0x825c3c },
  casing: { wide: 0.12, colour: 0x976433, surface: 'wood' },
};
// The long wall is split at each change of room behind it.
const OAK_WALLS = [9.4, 18.4, 24.6, 33.7].map(x => ({ near: [x, 5.6], ...HALL_WALL }));
const HIGH_BAYS = [16.2, 20.4, 24.6, 28.8, 33, 37.2];
// The ceiling is on the storey over the hall.
const HALL_LIGHTS = [
  { thing: 'ceilingGrille', places: HIGH_BAYS.flatMap(x => [[x, 0.67], [x, 3]]), wide: 3.1, deep: 0.14, y: 7.4 }, // prettier-ignore
  {
    ...{ thing: 'shadeLamp', places: HIGH_BAYS.map(x => [x, 1.85, 0]), y: 7.4 },
    ...{ shape: 'drum', twin: true, diffuser: true, wide: 0.94, high: 0.21, drop: 1.12, color: 0x9f7037, cord: 0x544433, light: 3.2 },
  },
];
const LIFT_SIGN = {
  thing: 'roomSign',
  places: [[19.32, 6.7, -Math.PI / 2]],
  y: 2.62,
  plate: { wide: 0.58, high: 0.16, from: 0, band: 0, color: 0x234771 },
  name: { text: 'ASANSÖR', high: 0.076, color: 0xf3f3ef },
  under: { text: '' },
};

// Eleven rows that rise from a stage of oak at the north wall, beside the door.
const lecture = (name, middle, door, side = door > middle ? -1 : 1) => ({
  name,
  serves: 'lectureRoom',
  dressing: AUDIENCE,
  towards: '-z',
  hall: {
    foot: [middle, 7.4],
    yaw: Math.PI,
    rows: 11,
    wide: 10,
    deep: 0.88,
    rise: 0.2,
    gap: 2,
    stage: { deep: 2.4, wood: 0xb98d58 },
    boards: null, // fixed to the wall behind the stage
    desks: { wood: 0xddd2ba, paint: 0x9b9d9e }, // cream boards before grey skirts, seats of red-brown wood
    seats: { wood: 0x7a3f2a },
  },
  floor: { surface: 'granite', colour: 0x5c5650 },
  wall: { ...PANELS, dado: { high: 1.2, surface: 'wood', colour: 0xab7f4e } },
  things: [
    {
      thing: 'roundSpeaker',
      places: [
        [middle - 3.95, 5.6, 0],
        [middle + 3.95, 5.6, 0],
      ],
      y: 3.75,
    },
    { thing: 'curtain', places: [[middle, 20.9, Math.PI]], y: 6.52, wide: 2.12, long: 1.73, cloth: 0x252426 },
    { thing: 'slidingBoards', places: [[middle, 5.6, 0]], y: 1.1, wide: 4.8 },
    { thing: 'rollScreen', places: [[middle, 5.6, 0]], y: 3.3, from: 0, wide: 3.2, high: 2 },
    ...[
      [11, 3.2],
      [16.5, 4.3],
    ].map(([z, y]) => ({
      thing: 'roundSpeaker',
      y,
      places: [
        [middle + side * 5.7, z, (-side * Math.PI) / 2],
        [middle - side * 6.1, z, (side * Math.PI) / 2],
      ],
    })),
    { thing: 'tubeTable', places: [[middle + 3.4, 7.2, 0]], y: 0.2, wide: 1.6, deep: 0.7 },
    // what whoever speaks has about them, and what the last lecture left
    { thing: 'laptop', places: [[middle + 3.1, 7.2, Math.PI]], y: 0.94 },
    { thing: 'papers', places: [[middle + 3.75, 7.25, 0.3]], y: 0.94 },
    { thing: 'waterBottle', places: [[middle + 4.05, 7.05, 0]], y: 0.94 },
    { thing: 'swivelChair', places: [[middle + 3.5, 6.45, 0.4]], y: 0.2 },
    { thing: 'lectern', places: [[middle - 3.1, 7.3, 0]], y: 0.2 },
    { thing: 'equipmentRack', places: [[middle + side * 5.3, 6.15, 0]] },
    { thing: 'extinguisher', places: [[middle + side * 5.6, 5.72, 0]], y: 0.45 },
    { thing: 'wallClock', places: [[middle + side * 4.6, 5.6, 0]], y: 3 },
    { thing: 'dayPack', places: [[middle + 2.2, 6.4, 1]], y: 0.2 },
  ],
  doors: [{ to: 'hall', at: [door, 5.6], wide: 1.6, high: 2.5, leaves: 2, look: { color: OAK } }],
});
const services = {
  cut: 'x',
  at: [21.6], // align the washroom partition with the far side of the shaft
  parts: [
    { name: 'stairs', sides: { hall: 'open' }, floor: FLOOR, things: [LIFT_SIGN] },
    {
      name: 'washrooms',
      use: 'washroom',
      doors: [{ to: 'stairs', at: [21.6, 10.4] }],
      floor: { surface: 'tile', colour: 0xd6d3cc },
      wall: { surface: 'tile', colour: 0xe9e7e2 },
    },
  ],
};
const middle = back => ({ cut: 'z', at: [13.4], parts: [services, back] });
const seminar = { name: 'seminar', use: 'seminarRoom', doors: [{ to: 'stairs', at: [18.4, 13.4], wide: 0.95 }] };

// One storey with the feet of two halls, and the one over it: behind the hall at the north wall.
const behind = (north, parts) => ({ cut: 'z', at: [5.6], parts: [north, { cut: 'x', at: [12.2, 27.6], parts }] });
const HALLS = [lecture('west', 6.1, 10.8), middle(seminar), lecture('east', 33.7, 29)];
const lower = (signs, north) => ({
  height: STOREY,
  rooms: roomsTold(behind(north, HALLS), {}, { signs }),
  stairs: UP,
});
const TO_MA = { at: [13, 0], wide: 1.8, high: 2.4, kind: 'open', name: 'to MA' };
// The landing over the west end of the hall, from which one looks down it to the street.
const gallery = (...doors) => ({
  name: 'hall',
  sides: { void: 'open' },
  floor: FLOOR,
  walls: OAK_WALLS.slice(0, 2),
  doors,
});
const HIGH_ROOM = {
  wall: PANELS,
  ceiling: { surface: 'panel', colour: 0xc9c7c2, high: 3 },
  lamps: { every: 3.2, size: 0.2 },
};
const TUTORS = { name: 'tutors', use: 'office', doors: [{ to: 'stairs', at: [18.4, 13.4], wide: 0.95 }] };
const TOPS = [{ name: 'west', over: 'west', ...HIGH_ROOM }, middle(TUTORS), { name: 'east', over: 'east', ...HIGH_ROOM }];
const over = (north, stairs) => ({
  height: STOREY,
  rooms: roomsTold(behind(north, TOPS), {}, { signs: {} }),
  stairs,
});
const UP = [
  { area: [12.4, 6.9, 17.2, 12.4], up: '+z', turns: 1, wide: 2, surface: 'granite', colour: 0x6b645d, rail: { colour: 0x1d1d1d } },
];

// The glass of the high halls: panes of five heights over each other in bars of grey metal.
const FRAME = 0x8f9294,
  ROWS = [0.93, 1.87, 0.93, 1.97, 0.71],
  PANES = [1, 1].map(wide => ({ wide, rows: ROWS })),
  TALL = { span: 2, sunk: 0.28, lights: PANES, frame: FRAME },
  FIELD = { surface: 'panel', colour: 0xc9ccca, sunk: true },
  BAYS = [12, 16.2, 20.4],
  HALF = { at: 23.75, width: 1.6, lights: PANES.slice(0, 1) };

const WINDOWED = { name: 'reading', use: 'seminarRoom', doors: ['hall'] },
  VOID = { name: 'void', over: 'hall', walls: OAK_WALLS, lamps: null },
  northern = (west, hall) => ({ cut: 'x', at: [6.6], parts: [west, hall] });

/** Two lecture halls beside each other on the ground, and two over them, round a stair in the middle. */
export default {
  name: 'V',
  at: [59.9, 221.2],
  y: 8.7,
  turn: -0.0377,
  outline: [
    [0, 0],
    [0, 21.1],
    [39.8, 21.1],
    [39.8, 0],
    // the stair's block stands out beside the bridge
    [11.7, 0],
    [11.7, -2.1],
    [6.6, -2.1],
    [6.6, 0],
  ],
  style: {
    ...LECTURES,
    called: {},
    floor: FLOOR,
    wall: WHITE,
    ceiling: { surface: 'paint', colour: 0xebeae6 },
    door: { color: 0x8a6a48 },
    rail: { high: 1, colour: 0x1d1d1d, hand: 0x1d1d1d },
  },
  front: {
    wall: TRAVERTINE,
    thick: 0.4,
    windows: null,
    crown: { high: 0.5, out: 0.02, ...TRAVERTINE, kind: 'parapet' },
  },
  fronts: [
    // To the street one strip of glass by the corner, two storeys and two, and a closed field between them.
    { near: [39.8, 10], storeys: [0], windows: { at: [18.6], width: 3.6, sill: 0.02, head: 2.65, ...TALL } },
    { near: [39.8, 10], storeys: [2], windows: { at: [18.6], width: 3.6, sill: 0.02, head: 2.9, ...TALL, under: FIELD } },
    // To the platform five broad ones and half a one between piers of stone. The porch and its door stand under the second.
    { near: [25, 0], storeys: [0], windows: { at: [3.6, ...BAYS, HALF], width: 3.25, sill: 0.12, head: 2.65, ...TALL } },
    { near: [25, 0], storeys: [2], windows: { at: [3.6, 7.8, ...BAYS, HALF], width: 3.25, sill: 0.12, head: 2.9, ...TALL } },
    { near: [25, 0], storeys: [3], windows: { at: [26.6], width: 1.3, sill: 0.8, head: 2.7, frame: FRAME } },
    { near: [20, 21.1], storeys: [1, 3], windows: { at: [6.1, 20, 33.7], width: 1.8, sill: 1.4, head: 2.8, frame: DARK } },
  ],
  roof: {
    ...{ kind: 'pitched', slope: 0.17, eave: -0.35, parapet: true, surface: 'seamed', colour: 0xa39c8e, wear: 0.2, soffit: { surface: 'metal', colour: 0x8d8a80 } },
    // behind the parapet, clear of the walls' own faces
    parts: [[[0.06, 0], [0.06, 21.1], [39.74, 21.1], [39.74, 0]]],
    ...{ gables: [[0.06, 10.5], [39.74, 10.5]], gable: { surface: 'seamed', colour: 0x8d877b } },
    houses: [{ at: [9.15, -0.3], wide: 5.1, deep: 3.6, high: 1.8 }],
  }, // prettier-ignore
  lifts: [{ area: [19.4, 5.6, 21.6, 7.8], door: '-x', cabin: { walls: 'wood', wood: OAK, mirror: true } }],
  storeys: [
    lower(
      { west: 'V-01', east: 'V-02' },
      {
        cut: 'x',
        at: [6.6],
        parts: [
          {
            name: 'cafe',
            use: 'cafe',
            sides: { hall: 'glass' },
            doors: [{ to: 'hall', wide: 1.6, leaves: 2, look: { panes: true } }],
          },
          {
            name: 'hall',
            walls: OAK_WALLS,
            doors: [
              {
                at: [32, 0],
                glazed: { wide: 3.25, high: 6.45, across: 2, up: [2.4, 0.9, 1.85, 0.9, 0.7], frame: FRAME },
                wide: 1.9,
                high: 2.4,
                leaves: 2,
                look: { color: DARK, panes: true },
                name: 'main',
              },
              { at: [13.4, 0], wide: 1, high: 2.4, look: { color: DARK, panes: true }, name: 'west' },
            ],
            things: [
              ...porterDesk([24.7, 2.45, 0], { color: OAK }),
              { thing: 'wallClock', places: [[23, 5.52, Math.PI]], y: 2.54 },
              { thing: 'paddedBench', wide: 1.85, places: [[26.55, 5, Math.PI]] },
              { thing: 'noticeBoard', places: [[26.55, 5.52, Math.PI]], y: 1.04, wide: 1.62 },
              {
                thing: 'wasteBin',
                places: [
                  [16.9, 0.45, 0],
                  [21.5, 0.45, 0],
                  [29.9, 0.45, 0],
                  [34.1, 0.45, 0],
                ],
                wide: 0.31,
                high: 0.64,
                color: 0x62402e,
              },
              ...HALL_LIGHTS,
              { thing: 'doormat', places: [[32, 1.3, 0]] },
              // where one waits for the lecture before: high tables under the windows, what is on this week, the machines
              {
                thing: 'highTable',
                places: [
                  [16.6, 1.5, 0.4],
                  [19.8, 1.3, 0],
                ],
              },
              {
                thing: 'highStool',
                places: [
                  [15.8, 1.7, 0.6],
                  [17.3, 1.8, -2],
                  [20.6, 1.4, -1],
                ],
              },
              {
                thing: 'paperCup',
                places: [[16.5, 1.65, 0]],
                y: 1.05,
              },
              { thing: 'laptop', places: [[19.8, 1.3, 0]], y: 1.08 },
              { thing: 'standingNotices', board: { roofed: false, of: 'iron', frame: 0x8e9499 }, places: [[22.4, 4.9, Math.PI]] },
              { thing: 'drinksCabinet', places: [[31.25, 5.1, Math.PI]] },
              {
                thing: 'pottedPlant',
                places: [
                  [22.9, 0.95, 0],
                  [32.8, 5.1, 0],
                ],
              },
            ],
          },
        ],
      },
    ),
    over(northern(WINDOWED, { cut: 'x', at: [15.2], parts: [gallery(TO_MA), VOID] }), UP),
    lower(
      { west: 'V-03', east: 'V-04' },
      northern(WINDOWED, {
        name: 'hall',
        walls: OAK_WALLS,
        things: [{ thing: 'paddedBench', places: [15.8, 19.6, 23.2, 26.6, 32.6].map(x => [x, 5, Math.PI]) }, ...HALL_LIGHTS],
      }),
    ),
    over(northern({ name: 'reading', use: 'computerRoom', doors: ['hall'] }, { cut: 'x', at: [15.2], parts: [gallery(), VOID] })),
  ],
};

// The platform between it and MA, level with the street: slabs, and along its north side a bed behind a low wall of the same stone. The path to A runs four metres lower at
// the foot of that wall (south-middle/50).
const EAST = 41.2, // metres: where the pavement of the street begins
  BED = { from: -5.1, to: -6.9, high: 0.86 },
  PORCH = { x: 32, wide: 4.3, deep: 3 },
  across = (x0, x1, z0, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], // prettier-ignore
  STEELWORK = { surface: 'grate', colour: STEEL, wear: 0.2 },
  BALCONY = across(15.2, 39.7, -1.25, 0);

const FOOT = 3.7; // metres the lower way lies under the platform

/** The platform's wall over the lower way as what climbs it knows it: a blind house of one storey (`creepers.js`). */
export const terrace = {
  name: 'Platform before V',
  ...{ at: [59.9, 221.2], y: 8.7 - FOOT, turn: -0.0377 },
  outline: across(-1.17, 40.47, BED.to - 0.17, BED.to + 1),
  front: { windows: null },
  storeys: [{ height: FOOT + BED.high, rooms: { name: 'earth', doors: [{ at: [20, BED.to + 1] }] } }],
};

/** What stands outside it. */
export const around = {
  services: { pipes: 0, boxes: 0, units: 0, hoods: 0, seed: 43 },
  decks: [
    // solid down to the lower way, round the block of the stair
    { outline: [[-1, BED.from], [-1, 0], [6.6, 0], [6.6, -2.1], [11.7, -2.1], [11.7, 0], [EAST, 0], [EAST, BED.from]], y: 0, thick: FOOT, foundation: true, surface: 'flags', colour: 0xa39c90, wear: 0.35 },
    // the earth of the bed, and the rail over the drop behind it
    { outline: across(-1, 40.27, BED.to, BED.from), y: BED.high - 0.08, thick: FOOT, surface: 'soil', colour: 0x5d4d3b, rail: { high: 0.6, colour: DARK, hand: DARK }, open: [[20, BED.from], [-1, -6], [40.3, -6]] },
    // the gallery of steel before the upper windows
    { outline: BALCONY, y: STOREY * 2 - 0.15, thick: 0.12, ...STEELWORK, rail: { high: 1.05, colour: STEEL, hand: STEEL }, open: [[27, 0]] },
  ],
  walls: [
    { line: [[-1, BED.from], [40.3, BED.from]], sunk: 0.5, high: BED.high, thick: 0.28, ...TRAVERTINE, cap: { high: 0.05, out: 0.03 } },
    // what holds it all towards the lower way, under ivy from end to end
    {
      ...{ line: [[-1, -0.03], [-1, BED.to], [40.3, BED.to], [40.3, BED.from - 0.03]], y: -FOOT, sunk: 1, high: FOOT + BED.high - 0.02, thick: 0.34 },
      ...{ surface: 'concrete', colour: 0x93897f, wear: 0.6, cap: { high: 0.05, out: 0.03 } },
    },
  ],
  // its slabs go on to the pavement
  aprons: [{ outline: across(EAST - 0.4, 44.4, BED.to, 1.5), y: -0.05, surface: 'flags', colour: 0xa39c90 }],
  porches: [
    // its sunshade on two thin posts
    { outline: BALCONY, y: STOREY * 2 - 0.15, under: 7.3, thick: 0.1, ...STEELWORK, piers: { places: [[39.6, -1.15], [15.3, -1.15]], size: [0.1, 0.1], surface: 'metal', colour: STEEL } }, // prettier-ignore
    // the box of stone before the door
    {
      outline: across(PORCH.x - PORCH.wide / 2, PORCH.x + PORCH.wide / 2, -PORCH.deep, 0),
      ...{ under: 2.5, thick: 0.45, ...TRAVERTINE },
      piers: { places: [-1, 1].map(side => [PORCH.x + side * (PORCH.wide / 2 - 0.2), -PORCH.deep / 2]), size: [0.4, PORCH.deep], ...TRAVERTINE },
    },
  ],
  things: [
    // unclipped shrubs in the bed
    { thing: 'clippedBush', shape: 'ball', wide: 1.15, high: 1, long: 0.12, shaggy: 0.25, places: Array.from({ length: 21 }, (_, i) => [0.6 + 1.92 * i, -5.95 - 0.12 * (i % 3), i]), y: BED.high - 0.12 },
    // panels for the sun on the southern slope, eight fields of them (the satellite, 2026)
    { thing: 'sunPanels', across: 4, rows: 4, tilt: 0.17, apart: 0.04, foot: 0.12, places: Array.from({ length: 8 }, (_, i) => [3 + 4.83 * i, 15.4, 0]), y: 16.35 },
  ],
}; // prettier-ignore

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'street', eye: [56, 1.7, -14], look: [30, 6, 6] },
  { name: 'door', eye: [35, 1.7, -4.6], look: [32, 2.2, 0] },
  { name: 'back', eye: [-15, 1.7, 36], look: [16, 6, 14] },
  { name: 'hall', eye: [36, 1.7, 1.2], look: [18, 2.4, 4.4] },
  { name: 'lecture hall', eye: [35.5, 3.9, 17.6], look: [33.4, 1.2, 6] },
  { name: 'from the stage', eye: [30.5, 1.9, 8.2], look: [35.5, 2.6, 19] },
  { name: 'coffee house', eye: [6, 1.6, 4.7], look: [2, 1.1, 1.2] },
  { name: 'gallery', eye: [14.4, 5.6, 2.6], look: [30, 3, 2.8] },
  { name: 'out to the hill', eye: [30, 1.7, 2.6], look: [40, 1.7, 2.6] },
];

/** Its name over its roof and on the maps: `h`, metres over the ground at which it stands. */
export const place = {
  name: 'V · Derslikler',
  x: 79.5,
  z: 232.4,
  h: 18.5,
  desc: 'The lecture halls V-01 to V-04, two over two: eleven rows of long desks before a stage of oak.',
};

/** What the map and the pictures tell of it. */
export const known = [
  'outline (map); four storeys of 3.9 m, 16 m to the top of the wall, a low roof of metal with fields of sun panels on its south side (satellite of 2026)',
  "all its walls to the street and the platform of travertine; strips and rows of windows two storeys high, the balcony and sunshade of steel, the box of stone before the door (the architects' pictures)",
  'the platform level with the street, its slabs and the bed behind a low wall; the way four metres lower at the foot of that wall',
  'the block of the stair beside the glazed bridge to MA',
  'lecture halls V-01 to V-04 alike: eleven rows, long desks, folding seats of red-brown wood, a stage of oak planks, two pairs of sliding white boards, oak panels, a tall double door of oak beside the stage, one window at the top of the back wall',
  'the halls two storeys high with oak boards and drum lights, seen from a landing at their west end down to the glass by the street',
];
/** What no source shows and is made up here. */
export const guessed = [
  'the south and the west wall',
  'which hall lies where, and 154 seats in each',
  'the position of the lift and porter, the stair, the washrooms, the seminar rooms, the offices and the room of computers',
  'the small door under the bridge',
];
