/**
 * What the rooms of the houses are furnished with where the engine's own uses (`ROOM_USES`) are not it: stores with steel shelves, the room of the machines,
 * the offices of a department's staff.
 *
 * @module
 */
import { WORKPLACES } from '../../geometry/rooms/workplace-uses.js';

const STEEL = 0x9ea3a6,
  BEECH = 0xb07a3c,
  CARTONS = { files: { goods: ['boxes', 'files'], colors: [0xb58a55, 0xa87c48, 0xd8d3c6, 0x2f4f7a, 0x23262b], full: 0.75 } };

const LISTS = {
  store: [
    ...['left', 'right'].flatMap(against => [0.2, 0.5, 0.8].map(along => ({ thing: 'steelShelves', against, along }))),
    { thing: 'filingCabinet', against: 'back', along: 0.5 },
    { thing: 'ladder', against: 'back', along: 0.85 },
    { thing: 'trolley', along: [0.5, 0.6], yaw: 0.4 },
  ],
  plant: [
    ...[0.12, 0.2, 0.28].map(along => ({ thing: 'equipmentRack', against: 'back', along })),
    { thing: 'fuseBox', against: 'back', along: 0.8, off: 0, up: 1.3 },
    { thing: 'ladder', against: 'left', along: 0.5 },
    { thing: 'bucket', against: 'right', along: 0.8 },
    // in a large one the machines stand in ranks with room to walk round each, and what mends them along the walls
    { thing: 'roofUnit', against: 'back', along: 0.6, off: 0.5, told: { wide: 1.6, deep: 0.9, high: 1.1 }, least: 14 },
    ...[0.3, 0.7].flatMap(u =>
      [0.45, 0.75].map(v => ({ thing: 'roofUnit', along: [u, v], told: { wide: 2, deep: 1.1, high: 1.25 }, least: 60 })),
    ),
    { thing: 'workBench', against: 'right', along: 0.35, least: 40 },
    { thing: 'steelShelves', against: 'left', along: 0.85, told: { color: STEEL }, least: 40 },
    { thing: 'steelShelves', against: 'right', along: 0.65, told: { color: STEEL }, least: 40 },
    { thing: 'extinguisher', against: 'front', along: 0.3, off: 0 },
  ],
};

/** Pale desks for two in rows, as in the campus's seminar rooms: they face the board, and the wall beside it is left for the screen. */
export const SEMINAR = [
  {
    thing: 'tubeTable',
    told: { wide: 1.4, deep: 0.55, top: { color: 0xe6e4de } },
    ...{ along: [0.5, 0.68], rows: [3, 3], beside: 0.42, aisle: 0.92 },
    seats: ['shellChair', { shell: 0xc5b99f }],
    ...{ sides: 1, many: 2, askew: 0.4 },
    bears: [['papers', -0.55, 0.15], ['openBook', 0.43, 0.2]], // prettier-ignore
    laid: 0.32,
  },
  { thing: 'whiteboard', against: 'back', along: 0.66, off: 0, up: 0.9, told: { written: 0.5 } },
  { thing: 'rollScreen', against: 'back', along: 0.22, off: 0 },
  { thing: 'lectern', against: 'back', along: 0.84, off: 1 },
];

const guest = (along, yaw = Math.PI) => ({ thing: 'shellChair', along, yaw, askew: 0.6, told: { shell: 0x23262b } });

const [DESK] = WORKPLACES.office,
  // what whoever works there has gathered along the walls, in the order it finds room
  GATHERED = [
    { thing: 'bookcase', against: ['left', 'right'], along: 0.22, told: { wood: BEECH }, share: 0.85, drift: 0.2 },
    { thing: 'fileShelves', against: ['left', 'right'], along: 0.55, told: CARTONS, share: 0.75, drift: 0.25 },
    { thing: 'glassCabinet', against: ['right', 'back'], along: 0.2, told: { color: BEECH }, share: 0.5, drift: 0.2 },
    { thing: 'filingCabinet', against: ['right', 'left'], along: 0.42, share: 0.7, drift: 0.3 },
    {
      thing: 'coatRail',
      against: ['front', 'right'],
      along: 0.85,
      off: 0,
      up: 0.75,
      told: { wide: 0.9, coats: { there: 0.5 } },
      share: 0.65,
    },
    {
      thing: 'noticeBoard',
      against: ['right', 'left'],
      along: 0.7,
      off: 0,
      up: 1.1,
      told: { wide: 1.2, high: 0.9 },
      share: 0.55,
      drift: 0.2,
    },
    { thing: 'pottedPlant', against: ['back', 'right', 'left'], along: 0.97, least: 18, share: 0.6 },
    { thing: 'wasteBin', against: ['back', 'left'], along: 0.3 },
  ];

// An office of the staff: a desk that sees the door, two chairs before it, and along the walls books, cartons, a coat and a plant.
const STAFF_OFFICE = [
  DESK,
  guest([0.42, 0.56], Math.PI - 0.25),
  guest([0.58, 0.56], Math.PI + 0.25),
  ...GATHERED,
  {
    thing: 'footTable',
    along: [0.8, 0.8],
    ...{ seats: 'shellChair', sides: 2, many: 1, askew: 0.6, least: 24, share: 0.7 },
    bears: [['papers', -0.2, 0.2], ['teaGlass', 0.4, -0.1]], // prettier-ignore
  },
];

// The same for two who share it, their desks side by side.
const SHARED_OFFICE = [
  { ...DESK, along: [0.3, 0.34] },
  { ...DESK, along: [0.72, 0.34], left: { many: 2.2, of: DESK.left.of }, down: { many: 0.8, of: [['dayPack', { color: 0x2d3a4a }]] } },
  guest([0.52, 0.62], Math.PI - 0.3),
  ...GATHERED,
];

/**
 * What a room is told so that it is furnished for a use.
 *
 * @param {string | object[] | undefined} use One of the engine's, `'store'` or `'plant'` as here, or a list of its own.
 * @returns {object} Words for a room of a plan.
 */
export function forUse(use) {
  if (use in LISTS) return { use: LISTS[use], serves: use };
  return use === 'washroom' ? { use, sign: 'WC' } : { use };
}

/** What a room of each use has on the campus, as `storeyRooms` takes it (`uses`): one comes into a classroom beside its board. */
export const USES = {
  classroom: { use: 'classroom', towards: '-x', sign: '{name}', along: 0.88 },
  ...Object.fromEntries(['office', 'seminarRoom', 'computerRoom', 'waitingRoom'].map(use => [use, { use, along: 0.3 }])),
  seminarDesks: { use: SEMINAR, serves: 'seminarRoom', sign: 'Seminer Odası' },
  ...Object.fromEntries(['store', 'plant', 'washroom'].map(use => [use, { ...forUse(use), along: 0.3 }])),
};

/** The rooms of a department's staff: offices for one and for two, a room to meet in and a kitchen. A house has them in place of the plain ones. */
export const STAFF = {
  office: { use: STAFF_OFFICE, serves: 'office', sign: 'Ofis', along: 0.3 },
  sharedOffice: { use: SHARED_OFFICE, serves: 'office', sign: 'Ofis', along: 0.3 },
  meetingRoom: { use: 'meetingRoom', sign: 'Toplantı Odası', along: 0.3 },
  kitchenette: { use: 'kitchenette', sign: 'Çay Ocağı', along: 0.28 },
};
