/**
 * AB, a house of micro- and nanotechnology. Outline from OpenStreetMap (© OpenStreetMap contributors, ODbL).
 * The entrance and rooms are inferred from the neighbouring science buildings, with the pale desks and chairs of a campus seminar room.
 * @module
 */
import { storeyRooms } from 'roamwright/geometry/premises/storey-pattern.js';
import { atDoor, studyTables } from 'roamwright/geometry/rooms/furniture-groups.js';
import { board, dressedAs, hose, pots, seats } from '../dress.js';
import { USES } from '../house-uses.js';
import { DAY, OFFICE } from '../hours.js';
import { SCIENCE } from '../notices.js';

const WHITE = 0xe6e4de,
  STONE = 0xc9b99a,
  OAK = 0x573d32,
  LINEN = 0xc5b99f,
  GRANITE = { surface: 'granite', colour: 0xaca59c, wear: 0.18 };

// Leave the wall beside the board for the screen. The desks face an inner partition, clear of the windows along the east wall.
const SEMINAR = [
  {
    thing: 'tubeTable',
    told: { wide: 1.4, deep: 0.55, top: { color: WHITE } },
    ...{ along: [0.5, 0.68], rows: [3, 3], beside: 0.42, aisle: 0.92 },
    seats: ['shellChair', { shell: LINEN }],
    ...{ sides: 1, many: 2, askew: 0.4 },
    bears: [['papers', -0.55, 0.15], ['openBook', 0.43, 0.2]], // prettier-ignore
    laid: 0.32,
  },
  { thing: 'whiteboard', against: 'back', along: 0.66, off: 0, up: 0.9, told: { written: 0.5 } },
  { thing: 'rollScreen', against: 'back', along: 0.22, off: 0 },
  { thing: 'lectern', against: 'back', along: 0.84, off: 1 },
];
const seminar = { use: SEMINAR, serves: 'seminarRoom', sign: 'Seminer Odası' },
  uses = {
    ...USES,
    meetingRoom: { use: 'meetingRoom', sign: 'Toplantı Odası', along: 0.32 },
    office: { ...USES.office, sign: 'Ofis' },
    northTalk: { ...seminar, towards: '-z' },
    southTalk: { ...seminar, towards: '+z' },
    kitchenette: { use: 'kitchenette', sign: 'Çay Ocağı', along: 0.28 },
  };

const STAIRS = [{ area: [-16.8, -4.5, -10.9, -1.1], up: '-x', turns: 1, surface: 'granite', colour: 0x827d76 }],
  MAIN = { at: [0, 0], wide: 1.8, high: 2.4, leaves: 2, name: 'main', look: { panes: true, of: 'iron' } },
  HALL = [
    board(SCIENCE, [-3.8, -4.39]),
    seats([-3.8, 4.16, Math.PI]),
    pots([-0.85, -3.8], [-0.75, 3.75], [-16, 3.7]),
    hose([-10.9, 4.39, Math.PI]),
  ];

// The stairs return to the same open landing on every floor. Both passages lead to windows at the ends of the building.
const FLOOR = {
  cut: 'z',
  at: [-4.5, 4.5],
  parts: [
    {
      cut: 'x',
      at: [-9.8, -7],
      parts: [
        { cut: 'z', at: [-16, -10.2], parts: [{ slot: 'northWest', to: 'north' }] },
        { name: 'north', floor: GRANITE, sides: { hall: 'open' } },
        { cut: 'z', at: [-17, -12], parts: [{ slot: 'northEast', to: 'north' }] },
      ],
    },
    { name: 'hall', floor: GRANITE, wall: { surface: 'paint', colour: WHITE, dado: { high: 1.2, surface: 'stone', colour: STONE } } },
    {
      cut: 'x',
      at: [-9.8, -7],
      parts: [
        { cut: 'z', at: [10, 16], parts: [{ slot: 'southWest', to: 'south' }] },
        { name: 'south', floor: GRANITE, sides: { hall: 'open' } },
        { cut: 'z', at: [12, 17], parts: [{ slot: 'southEast', to: 'south' }] },
      ],
    },
  ],
};
const rooms = (hall, north, south) =>
  storeyRooms(
    FLOOR,
    {
      hall,
      northWest: ['northEnd', 'northOffice', ['tea', 'kitchenette']],
      northEast: ['windowOffice', 'eastOffice', north],
      southWest: [['wc', 'washroom'], 'westOffice', 'cornerOffice'],
      southEast: [south, 'southOffice', 'southEnd'],
    },
    { uses, use: 'office' },
  );
const landing = { things: [...HALL, ...studyTables(LINEN, [-3.7, -2.45])] };
const entrance = { doors: [MAIN], things: [...HALL, { thing: 'doormat', wide: 1.8, deep: 1.1, places: [[-0.95, 0, Math.PI / 2]] }] };

/** The house as `readBuilding` takes it, the main entrance at the origin facing east. */
export default {
  name: 'AB',
  ...{ at: [-162.2, 112.7], y: 6.8, turn: 0.11 },
  outline: [[-16.8, -22], [-16.8, 21.8], [0, 21.8], [0, -22]], // prettier-ignore
  style: {
    ...dressedAs(SCIENCE, ['microscope', 'circuitBoard', 'beaker', 'book']),
    wall: { surface: 'paint', colour: 0xeeece6, wear: 0.08, skirting: { colour: 0x8c8a84, surface: 'granite' } },
    floor: { surface: 'tile', colour: 0xc6c1b8, wear: 0.15 },
    called: { office: 'Office', seminarRoom: 'Seminar room', kitchenette: 'Kitchenette', meetingRoom: 'Meeting room' },
    door: { color: OAK },
    rail: { high: 1, colour: 0x64676a, hand: OAK },
  },
  lifts: [{ area: [-16.8, -1.1, -14.3, 1.4], door: '+x' }],
  storeys: [
    {
      height: 4.2,
      front: { wall: { surface: 'stone', colour: STONE } },
      stairs: STAIRS,
      rooms: rooms(entrance, ['seminarNorth', 'northTalk', [-7, -10.6]], ['seminarSouth', 'southTalk', [-7, 10.6]]),
    },
    {
      height: 3.7,
      stairs: STAIRS,
      rooms: rooms(landing, ['seminarNorth', 'northTalk', [-7, -10.6]], ['seminarSouth', 'southTalk', [-7, 10.6]]),
    },
    { height: 3.7, stairs: STAIRS, rooms: rooms(landing, 'northStudy', ['meeting', 'meetingRoom']) },
    { height: 3.7, stairs: STAIRS, rooms: rooms(landing, ['meeting', 'meetingRoom'], 'southStudy') },
    { height: 3.7, rooms: rooms(landing, 'northStudy', 'southStudy') },
  ],
  front: {
    wall: { surface: 'render', colour: WHITE, wear: 0.06 },
    windows: { every: 2.9, width: 1.1, sill: 1.1, head: 2.2, panes: [1, 1] },
    crown: { kind: 'parapet', high: 0.9, surface: 'render', colour: WHITE, wear: 0.25 },
  },
};

/** What stands outside it, in the plan's frame, heights over its ground floor: `things` as a room has them, `flights` as `layFlight` takes them (each foot is the
 *  land's level there), `colonnades` and `bridges` as the questions on the form of a plan have them. */
export const around = {
  services: { pipes: 14, boxes: 0.06, units: 4, hoods: 6, seed: 29 },
  things: [
    ...atDoor([0.02, 0, Math.PI / 2], { lamps: false }),
    { thing: 'wallName', letters: { text: 'AB', high: 0.6, out: 0.05, color: 0x4a4642 }, y: 3.2, places: [[0.03, 3.4, Math.PI / 2]] },
    { thing: 'doorCanopy', wide: 3.8, deep: 1.8, high: 2.8, thick: 0.22, posts: 0, lamps: 2, color: STONE, places: [[0, 0, Math.PI / 2]] },
  ],
  ways: [
    {
      line: [
        [2.8, 0],
        [5.6, 0],
      ],
      width: 3.4,
    },
  ],
  flights: [{ from: [2.9, 0], to: [1.9, 0], y0: -0.48, y1: 0, width: 3.4, steps: 3, colour: 0xb7aa90 }],
};

/** Who is in it and when, for whoever lets people in, as in the other houses. */
export const people = [
  { rooms: ['seminarNorth', 'seminarSouth'], use: 'shellChair', does: 'listen', share: 0.4, hours: DAY },
  { use: 'whiteboard', does: 'teach', many: 1, hours: DAY },
  { use: 'swivelChair', does: 'write', share: 0.35, hours: OFFICE },
  { rooms: ['hall'], use: 'corridor', does: 'walk', many: 3, hours: OFFICE },
  { rooms: ['hall'], use: 'beamSeats', does: 'sit', with: ['phone'], share: 0.3, hours: OFFICE },
];

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'front', eye: [26.3, 0.9, 18.2], look: [-6, 7, 0] },
  { name: 'door', eye: [9, 1.1, 3], look: [0, 1.8, 0] },
  { name: 'hall', eye: [-1.65, 1.62, 0.8], look: [-12.5, 1.45, -0.4], fov: 68 },
  { name: 'corridor', eye: [-8.1, 1.62, -3.6], look: [-8.6, 1.45, -17] },
  { name: 'seminar', eye: [-1, 1.68, -5.25], look: [-4.3, 1.34, -11.7], fov: 72 },
  { name: 'office', eye: [-10.55, 1.62, -11.1], look: [-14.4, 1.18, -14.3], fov: 68 },
  { name: 'tea', eye: [-10.7, 1.62, -9.4], look: [-14, 1.2, -6.6], fov: 72 },
];
