/**
 * What the rooms of the houses are furnished with where the engine's own uses (`ROOM_USES`) are not it: stores with steel shelves, the room of the machines.
 *
 * @module
 */
const STEEL = 0x9ea3a6;

const LISTS = {
  store: [
    ...['left', 'right'].flatMap(against => [0.2, 0.5, 0.8].map(along => ({ thing: 'steelShelves', against, along }))),
    { thing: 'filingCabinet', against: 'back', along: 0.5 },
    { thing: 'ladder', against: 'back', along: 0.85 },
    { thing: 'trolley', along: [0.5, 0.6], yaw: 0.4 },
  ],
  plant: [
    ...[0.12, 0.2, 0.28].map(along => ({ thing: 'equipmentRack', against: 'back', along })),
    ...[0.5, 0.62].map(along => ({ thing: 'coolingBox', against: 'back', along })),
    { thing: 'fuseBox', against: 'back', along: 0.8, off: 0, up: 1.3 },
    { thing: 'ladder', against: 'left', along: 0.5 },
    { thing: 'bucket', against: 'right', along: 0.8 },
    // in a large one the machines stand in ranks with room to walk round each, and what mends them along the walls
    ...[0.3, 0.7].flatMap(u => [0.38, 0.72].map(v => ({ thing: 'coolingBox', along: [u, v], least: 40 }))),
    ...[0.5].flatMap(u => [0.38, 0.72].map(v => ({ thing: 'equipmentRack', along: [u, v], least: 60 }))),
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
