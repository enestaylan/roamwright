/**
 * What the rooms of the houses are furnished with where the engine's own uses (`ROOM_USES`) are not it: stores with steel shelves, the room of the machines, and
 * the cafés.
 *
 * @module
 */
const OAK = 0x9a6b3c,
  STEEL = 0x9ea3a6;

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

/**
 * A counter with coffee and cake, and tables before it.
 *
 * @param {object} o
 * @param {number[]} o.chairs The colours of the chairs, by turns.
 * @param {number} [o.counter] The colour of its counters.
 * @param {number} [o.top] And of the tables' tops.
 * @param {number[]} [o.rows=[3, 3]] Tables, `[across, down]`.
 * @returns {object[]} A use.
 */
export const coffeeHouse = ({ chairs, counter = OAK, top = OAK, rows: [across, down] = [3, 3] }) => [
  { thing: 'cakeCounter', against: 'back', along: 0.34, off: 1.1, told: { wide: 1.8, color: counter } },
  { thing: 'coffeeCounter', next: 0.02, told: { wide: 2, color: counter } },
  { thing: 'menuBoard', against: 'back', along: 0.5, off: 0, up: 1.9 },
  { thing: 'glassRefrigerator', against: 'back', along: 0.1 },
  { thing: 'steelShelves', against: 'back', along: 0.92, told: { color: STEEL } },
  ...Array.from({ length: across * down }, (_, i) => ({
    ...{ thing: 'roundTable', told: { wide: 0.75, wood: top } },
    along: [((i % across) + 0.5) / across, 0.48 + (0.46 * (Math.floor(i / across) + 0.5)) / down],
    seats: ['shellChair', { color: chairs[i % chairs.length] }],
    many: 1,
    bears: i % 2 ? [['cup', -0.3, 0.3]] : [['cup', 0.4, 0.2], ['plate', -0.3, -0.3]], // prettier-ignore
  })),
  { thing: 'sortingBins', against: 'front', along: 0.92 },
];
