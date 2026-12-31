/**
 * SN and SL, the low laboratories south of SA: two storeys of pale render under hipped roofs. Their outlines are from OpenStreetMap (© OpenStreetMap contributors,
 * ODbL). The main doors face the path between them and SA; SL has a second where the path from SA ends at its wall. How the rooms lie is inferred: they are fitted
 * out as the campus's teaching laboratories for physics and chemistry, its classrooms and its research laboratories are.
 *
 * @module
 */
import { storeyRooms } from 'roamwright/geometry/premises/storey-pattern.js';
import { atDoor, studyTables } from 'roamwright/geometry/rooms/furniture-groups.js';
import { RESEARCH } from 'roamwright/geometry/rooms/research-uses.js';
import { usesTold } from 'roamwright/geometry/rooms/room-uses.js';
import { board, dressedAs, hose, pots, seats } from '../dress.js';
import { SEMINAR, STAFF, USES } from '../house-uses.js';
import { DAY, OFFICE } from '../hours.js';
import { SCIENCE } from '../notices.js';

const RENDER = 0xd6d0c2,
  WHITE = 0xeeece6,
  BUFF = 0xd9c79a,
  SIDE = 13.2, // how far along its front SL's second door is
  OAK = 0x573d32,
  LINEN = 0xc5b99f,
  GRANITE = { surface: 'granite', colour: 0xb1aca2, wear: 0.15 },
  WHITE_TOP = { top: { color: 0xe6e6e2 } }; // chemistry is taught at white tops

// Long pale desks on black frames before the board, and pegs for coats along the wall.
const LESSONS = [
  { ...SEMINAR[0], told: { ...SEMINAR[0].told, frame: { color: 0x26282a } }, rows: [4, 6], beside: 0.1, way: 0.9 },
  ...SEMINAR.slice(1),
  { thing: 'coatRail', against: ['left', 'right'], along: 0.3, off: 0, up: 0.75, told: { wide: 2, coats: { there: 0.3 } } },
];

// Along the walls of a laboratory: white coats by the door, what is announced, and the glass that is not in use.
const COATS = { wide: 2, coats: { cloth: [0xecebe6, 0xe2e4e2, 0xf0eee8], there: 0.7 } },
  BY_THE_WALLS = [
    { thing: 'coatRail', against: ['left', 'right'], along: 0.62, off: 0, up: 0.75, told: COATS },
    { thing: 'noticeBoard', against: ['right', 'left'], along: 0.5, off: 0, up: 1.1, told: { wide: 1.8, high: 1 } },
    { thing: 'glassCabinet', against: ['left', 'right'], along: 0.15 },
    { thing: 'glassCabinet', against: ['right', 'left'], along: 0.7 },
  ];

// The boards are on the walls to the corridors, or on those between two rooms, and the windows are behind the class or beside it.
const lab = { serves: 'laboratory', sign: 'Laboratuvar', towards: '-z', along: 0.12 },
  uses = {
    ...USES,
    ...STAFF,
    laboratory: { ...lab, use: [...usesTold('laboratory', { labIsland: WHITE_TOP, labBench: WHITE_TOP }), ...BY_THE_WALLS] },
    wetLab: { ...lab, use: [...RESEARCH.wetLab, ...BY_THE_WALLS] },
    physicsLab: { ...lab, use: 'physicsLab' },
    computerRoom: { ...USES.computerRoom, towards: '-z', along: 0.12 },
    seminar: { ...USES.seminarDesks, towards: '-z', along: 0.12 },
    lessons: {
      ...{ use: LESSONS, serves: 'classroom', sign: 'Derslik', towards: '-z', along: 0.12 },
      wall: {
        surface: 'paint',
        colour: WHITE,
        wear: 0.08,
        dado: { high: 1.1, surface: 'paint', colour: BUFF },
        skirting: { colour: 0x8c8a84, surface: 'granite' },
      },
    },
  };

const common = {
    turn: -0.045,
    style: {
      ...dressedAs(SCIENCE, ['microscope', 'oscilloscope', 'beaker', 'book']),
      wall: { surface: 'paint', colour: WHITE, wear: 0.08, skirting: { colour: 0x8c8a84, surface: 'granite' } },
      floor: { surface: 'tile', colour: 0xc6c1b8, wear: 0.15 },
      door: { color: OAK },
      rail: { high: 1, colour: 0x64676a, hand: OAK },
    },
    front: {
      wall: { surface: 'render', colour: RENDER, wear: 0.06 },
      windows: { every: 3, width: 1.7, sill: 1, head: 2.4, panes: [2, 1] },
      crown: { kind: 'eave', high: 0.35, out: 0.5, surface: 'metal', colour: 0x746458 },
    },
    // South-middle 32 and nanotam-unam 02 show the warm hips. The pitch follows T across the square.
    roof: { kind: 'pitched', parts: 'wings', slope: 0.26, eave: 0.55, surface: 'pantiles', colour: 0xbc8766, gutter: true },
  },
  main = { at: [0, 0], wide: 1.6, high: 2.3, leaves: 2, name: 'main', look: { panes: true, of: 'iron' } },
  mat = { thing: 'doormat', wide: 1.5, deep: 1, places: [[0, 0.85, 0]] };
const open = to => ({ floor: GRANITE, sides: { [to]: 'open' } }),
  stair = (area, up) => [{ area, up, turns: 1, surface: 'granite', colour: 0x827d76 }];

// SN: the hall runs across the house with the stair at its east wall. A corridor along the west windows leads to the rooms behind it.
const narrow = (at, told) =>
  storeyRooms(
    {
      cut: 'z',
      at: [6.8],
      parts: [
        { name: 'hall', floor: GRANITE },
        {
          cut: 'x',
          at: [-3.1],
          parts: [
            { name: 'corridor', ...open('hall') },
            { cut: 'z', at, parts: [{ slot: 'east', to: 'corridor' }] },
          ],
        },
      ],
    },
    told,
    { uses, use: 'office' },
  );

const narrowHouse = {
  ...{ ...common, name: 'SN', at: [-83.5, 198.7], y: 8.2 },
  outline: [[5.4, 0], [5.5, 10], [6.2, 18.4], [6.2, 22.5], [-5.2, 22.7], [-5.3, 0]], // prettier-ignore
  storeys: [
    {
      height: 3.8,
      stairs: stair([2.75, 1.4, 5.35, 6.7], '+z'),
      rooms: narrow([9.6, 16], {
        hall: {
          doors: [main],
          things: [mat, board(SCIENCE, [-1.8, 6.69, Math.PI]), seats([-5, 3.4, Math.PI / 2]), pots([-4.8, 0.6], [2.2, 6.3])],
        },
        east: [
          ['wc', 'washroom'],
          ['wetLab', 'wetLab'],
          ['openLab', 'laboratory'],
        ],
      }),
    },
    {
      height: 3.5,
      rooms: narrow([9.6, 16, 19.4], {
        hall: { things: [board(SCIENCE, [0, 6.69, Math.PI]), pots([-4.8, 0.6]), ...studyTables(LINEN, [-2.6, 2.4])] },
        east: [['tea', 'kitchenette'], ['seminar', 'seminar'], 'middleOffice', 'southOffice'],
      }),
    },
  ],
};

// SL: a corridor through its whole length, the hall and the small rooms before it, the laboratories and classrooms behind it. The side hall is on the ground floor alone.
const WEST = { slot: 'west', to: 'corridor' },
  EAST = { slot: 'east', to: 'corridor' },
  HALL = { name: 'hall', ...open('corridor') },
  BEHIND = [
    { name: 'corridor', floor: GRANITE },
    { cut: 'x', at: [-11.8, -1, 9.4, 19.4], parts: [{ slot: 'south', to: 'corridor' }] },
  ],
  BY_SIDE_HALL = {
    cut: 'x',
    at: [9.2, 11.9, 14.5, 19.2],
    parts: [{ slot: 'mid', to: 'corridor' }, { name: 'sideHall', ...open('corridor') }, EAST],
  },
  below = { cut: 'z', at: [8.2, 10.8], parts: [{ cut: 'x', at: [-9.2, -4, 4.2], parts: [WEST, HALL, BY_SIDE_HALL] }, ...BEHIND] },
  above = {
    ...below,
    parts: [{ cut: 'x', at: [-9.2, -4, 4.2], parts: [WEST, HALL, { cut: 'x', at: [9.2, 14.2, 19.2], parts: [EAST] }] }, ...BEHIND],
  };

const longHouse = {
  ...{ ...common, name: 'SL', at: [-60, 200], y: 8 },
  outline: [[-14.5, 9.8], [-14.3, 18.2], [-11.8, 18.1], [-11.8, 25.3], [19.5, 25.2], [19.4, 18.4], [24.2, 18.3], [24.1, 0], [-14.5, 0]], // prettier-ignore
  storeys: [
    {
      height: 3.8,
      stairs: stair([-3.9, 1.5, -1.3, 7.2], '-z'),
      rooms: storeyRooms(
        below,
        {
          hall: {
            doors: [main],
            things: [mat, board(SCIENCE, [4.09, 2.4, -Math.PI / 2]), seats([3.86, 5.6, -Math.PI / 2]), pots([3.7, 0.6])],
          },
          sideHall: { doors: [{ ...main, at: [SIDE, 0], wide: 1.4, name: 'side' }], things: [{ ...mat, places: [[SIDE, 0.85, 0]] }] },
          corridor: { things: [hose([1.6, 10.69, Math.PI])] },
          west: [['cornerOffice', 'sharedOffice'], 'westOffice'],
          mid: [
            ['wc', 'washroom'],
            ['closet', 'store'],
          ],
          east: ['eastOffice', ['prep', 'wetLab']],
          south: [
            ['store', 'store'],
            ['physics', 'physicsLab'],
            ['chemistry', 'laboratory'],
            ['lessons', 'lessons'],
            ['meeting', 'meetingRoom'],
          ],
        },
        { uses, use: 'office' },
      ),
    },
    {
      height: 3.5,
      rooms: storeyRooms(
        above,
        {
          hall: { things: [board(SCIENCE, [4.09, 2.4, -Math.PI / 2]), pots([3.7, 0.6]), ...studyTables(LINEN, [1.4, 4])] },
          corridor: { things: [hose([1.6, 10.69, Math.PI])] },
          west: [['cornerOffice', 'sharedOffice'], 'westOffice'],
          east: [['wc', 'washroom'], ['tea', 'kitchenette'], 'eastOffice', 'endOffice'],
          south: [
            ['store', 'store'],
            ['research', 'laboratory'],
            ['seminar', 'seminar'],
            ['computers', 'computerRoom'],
            ['meeting', 'meetingRoom'],
          ],
        },
        { uses, use: 'office' },
      ),
    },
  ],
};

/** Both houses as `readBuilding` takes them, SN and then SL, each with its main door at the origin. */
export default [narrowHouse, longHouse];

// The name beside the main door, and a slab over every door.
const CANOPY = { thing: 'doorCanopy', wide: 3, deep: 1.4, high: 2.6, thick: 0.18, posts: 0, lamps: 1, color: RENDER };
const byDoor = text => [
  ...atDoor([0, -0.02, Math.PI], { lamps: false, bins: 3 }),
  { thing: 'wallName', letters: { text, high: 0.5, out: 0.04, color: 0x4a4642 }, y: 2.6, places: [[-2.2, -0.02, Math.PI]] },
];

/** What stands outside either, SN's first, in the plan's frame, heights over its ground floor: `things` as a room has them, `flights` as `layFlight` takes them (each foot is the
 *  land's level there), `colonnades` and `bridges` as the questions on the form of a plan have them. SL's way comes up steps, for the land falls away before it; the path from SA
 *  to its side door is on the map. */
export const around = [
  {
    ways: [{ line: [[0, -10.4], [0, 0]] }], // prettier-ignore
    services: { pipes: 14, boxes: 0.08, seed: 31 },
    things: [...byDoor('SN'), { ...CANOPY, places: [[0, 0, Math.PI]] }],
  },
  {
    ways: [{ line: [[0, -10.6], [0, 0]], width: 2.4 }], // prettier-ignore
    flights: [{ from: [0, -7.2], to: [0, -2.9], y0: -2.38, y1: 0, width: 2.4, steps: 15, surface: 'concrete', colour: 0xb4afa3, rail: { at: [0, 1] } }], // prettier-ignore
    services: { pipes: 14, boxes: 0.08, seed: 37 },
    things: [...byDoor('SL'), { ...CANOPY, places: [[0, 0, Math.PI], [SIDE, 0, Math.PI]] }], // prettier-ignore
  },
];

/** Who is in it and when, for whoever lets people in, as in the other houses. */
export const people = [
  { rooms: ['wetLab', 'openLab', 'chemistry', 'physics'], use: 'highStool', does: 'write', share: 0.4, hours: DAY },
  { rooms: ['lessons', 'seminar'], use: 'shellChair', does: 'listen', share: 0.4, hours: DAY },
  { use: 'whiteboard', does: 'teach', many: 1, hours: DAY },
  { use: 'swivelChair', does: 'write', share: 0.35, hours: OFFICE },
  { rooms: ['hall'], use: 'corridor', does: 'walk', many: 3, hours: OFFICE },
  { rooms: ['hall'], use: 'beamSeats', does: 'sit', with: ['phone'], share: 0.3, hours: OFFICE },
];

/** Where one sees it best, SN's first: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  [
    { name: 'front', eye: [-12, 1, -16], look: [2, 3, 2] },
    { name: 'hall', eye: [-4.8, 1.65, 0.9], look: [3.4, 1.2, 5], fov: 72 },
    { name: 'laboratory', eye: [-2.6, 1.65, 10.2], look: [4.6, 1, 14.8], fov: 72 },
    { name: 'seminar', eye: [5.4, 5.45, 15.4], look: [-1.5, 4.8, 10], fov: 72 },
  ],
  [
    { name: 'front', eye: [-22.7, 1.5, -15], look: [4, 3, 4] },
    { name: 'hall', eye: [3.4, 1.65, 0.9], look: [-3, 1.3, 8], fov: 72 },
    { name: 'side door', eye: [9, 1.4, -8], look: [13.6, 1.6, 0] },
    { name: 'corridor', eye: [-13.6, 1.65, 9.5], look: [6, 1.4, 9.6] },
    { name: 'physics', eye: [-11, 1.7, 24.4], look: [-5, 1, 14], fov: 72 },
    { name: 'chemistry', eye: [-0.4, 1.7, 24.4], look: [5.4, 1, 14], fov: 72 },
    { name: 'lessons', eye: [18.7, 1.7, 24.4], look: [13, 1.1, 12], fov: 72 },
    { name: 'computers', eye: [11.6, 5.5, 24.4], look: [17.5, 4.7, 13.5], fov: 72 },
  ],
];
