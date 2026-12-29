/**
 * The towers of a city of a hundred and thirty years, each age with its own: lofts with a heavy cornice, blocks of stone and brick that step back like a cake,
 * slender shafts of limestone with a crown, dark slabs with their storeys of louvres, white ones of fins, flats with balconies, granite under a pointed roof,
 * blue glass that runs up past its own roof, and needles. Every row is a way of building for `buildHouse`: take it as it is, or change what is to be otherwise. Worker-safe.
 *
 * ```js
 * import { TOWER_STYLES, towerStyle } from 'roamwright/geometry/towns/tower-styles.js';
 * import { buildHouse } from 'roamwright/geometry/towns/city-building.js';
 *
 * const footprint = [[0, 0], [52, 0], [52, -44], [0, -44]];
 * buildHouse({ footprint, height: 180, age: 95, seed: 3, style: towerStyle({ height: 180, age: 95 }, () => 0.4) });
 * // the same city in red stone and with green copper roofs
 * const spire = { ...TOWER_STYLES.spire, walls: [['stone', [0x9a6a58]]], slates: [0x5f8f7c] };
 * buildHouse({ footprint, height: 230, age: 95, seed: 3, style: spire });
 * ```
 *
 * @level part
 * @need towers of every age for a city's skyline, with set-backs, crowns, louvred storeys and full roofs
 * @module
 */

const GRAVEL = ['gravel', [0x8f897d, 0x7d786e, 0xa29b8c]],
  PALE = ['panel', [0x8f8e88, 0x7e7d76, 0x9e9d96]],
  FELT = ['felt', [0x55524d, 0x6b6862, 0x46443f]],
  COPPER = [0x7d9a8c, 0x728b80, 0x8aa296, 0x5f6a66],
  LIMESTONES = [0xc8bda6, 0xbdb29c, 0xd0c7b4, 0xb3a88f],
  BUFFS = [0xb89c78, 0xc2aa88, 0xa88a68, 0xb5906c],
  REDS = [0x8a5240, 0x7b4a3b, 0x96604a, 0x6f4436],
  metal = (...colours) => ['metal', colours];

/**
 * The rows by name: a way of building (`CityStyle`) that begins `like` one of the engine's, with `often`, how much of its age it is.
 */
export const TOWER_STYLES = Object.freeze({
  loft: {
    ...{ like: 'bank', often: 3, ages: [85, 140], heights: [18, 62], storey: 3.9, bay: [2.6, 3.4] },
    walls: [['brick', REDS], ['brick', BUFFS], ['stone', LIMESTONES]],
    ...{ frames: [0x2c302f, 0x3f4a44, 0x6a6a60], roofs: [FELT, GRAVEL], top: 'heavy', setbacks: 0 },
    extras: { tank: 0.9 },
  },
  tenement: {
    ...{ like: 'walkup', often: 2, ages: [95, 145], heights: [12, 26] },
    walls: [['brick', REDS], ['brick', REDS], ['brick', BUFFS], ['render', [0xc9c0ae, 0xb9b0a0]]],
    ...{ roofs: [['panel', [0x94938d, 0x85847d]], FELT] },
  },
  cake: {
    ...{ like: 'bank', often: 5, ages: [64, 110], heights: [45, 175], storey: 3.6, bay: [2.5, 3.2] },
    walls: [['brick', BUFFS], ['stone', LIMESTONES], ['brick', [0xcfc8b8, 0xc2baa8]], ['brick', REDS]],
    trim: ['stone', [0xc6bca6, 0xb7ac95]],
    window: { kind: 'sash', share: [0.5, 0.62], height: 0.6, reveal: 0.22 },
    ...{ top: 'coping', roofs: [GRAVEL, FELT, ['flags', [0x9c6a54]]], roof: [['flat', 12], ['lantern', 3], ['pyramid', 1]], slates: COPPER },
    masses: { foot: [20, 38], steps: [3, 6], inset: [2.2, 4.2], by: 0.78, slender: 1.8, corners: 'notch', cut: 3.4 },
    extras: { tank: 0.9 },
  },
  spire: {
    ...{ like: 'bank', often: 3, ages: [84, 118], heights: [115, 390], storey: 3.65, bay: [2.7, 3.3], ground: 7 },
    walls: [['stone', LIMESTONES], ['stone', [0xbfb7a8, 0xc9c3b6]], ['brick', [0xb59a7c, 0xc3b196]]],
    window: { kind: 'sash', share: [0.52, 0.6], height: 0.62, reveal: 0.34 },
    ...{ top: 'plain', roofs: [GRAVEL], roof: [['lantern', 3], ['pyramid', 2], ['flat', 1]], slates: COPPER },
    masses: { foot: [28, 50], steps: [2, 5], inset: [4, 8], by: 0.4, slender: 2.1, corners: 'notch', cut: 4.5, cap: { steps: 3, high: 6.5, inset: 1.7 } },
    extras: { tank: 0.7 },
  },
  slab: {
    ...{ like: 'glass', often: 4, ages: [42, 70], heights: [55, 260], storey: 3.75, bay: [1.4, 1.65] },
    walls: [metal(0x2b2a28, 0x33302b), metal(0x4a3c2e, 0x57462f), metal(0x35443f, 0x2f4143), metal(0x8d9492, 0xa3a8a5)],
    trim: metal(0x2b2c2c, 0x3c3a36),
    ...{ frames: [0x26282a, 0x4b3f31, 0x7f8584], roofs: [GRAVEL, FELT], setbacks: 0 },
    masses: { plant: { every: 72, high: 7 } },
  },
  fins: {
    ...{ like: 'bank', often: 3, ages: [38, 68], heights: [60, 250], storey: 3.8, bay: [2.2, 3], ground: 8 },
    walls: [['stone', [0xd6d2c8, 0xc9c4b8]], ['stone', [0xb9b2a4, 0xcbc3b2]], ['concrete', [0xb8b2a6, 0xa9a398]]],
    trim: ['stone', [0xc9c4b8, 0xb9b3a6]],
    window: { kind: 'plate', share: [0.56, 0.68], height: 0.72, reveal: 0.42 },
    ...{ frames: [0x24282a, 0x35302a], top: 'cap', roofs: [GRAVEL, PALE], setbacks: 0 },
    ...{ masses: { plant: { every: 90, high: 7 } }, extras: {} },
  },
  bands: {
    ...{ like: 'ribbon', often: 2, ages: [40, 72], heights: [35, 150], storey: 3.7 },
    walls: [['brick', [0xc9c4b6, 0xbab4a4]], ['stone', [0xb8b0a0]], ['panel', [0xc4c1b8, 0x8f8f8a]], ['brick', [0x8a5a48]]],
    ...{ roofs: [GRAVEL, FELT], setbacks: 0 },
    masses: { foot: [24, 40], steps: [1, 4], inset: [3, 5], by: 0.7, slender: 1.4 },
  },
  flats: {
    ...{ like: 'infill', often: 3, ages: [24, 68], heights: [30, 165], storey: 2.95, bay: [3, 3.8] },
    walls: [['brick', [0xcac3b4, 0xd2cdc0]], ['brick', BUFFS], ['brick', REDS], ['concrete', [0xb5afa3]]],
    window: { kind: 'tilt', share: [0.5, 0.66], height: 0.56, reveal: 0.12 },
    ...{ top: 'coping', roofs: [PALE, GRAVEL], setbacks: 0 },
    ...{ masses: { foot: [15, 26], steps: [1, 2], inset: [3, 6], by: 0.4, slender: 1.5 }, extras: { balconies: 0.75, tank: 0.75 } },
  },
  granite: {
    ...{ like: 'lattice', often: 4, ages: [27, 45], heights: [70, 290], storey: 3.8, bay: [2.8, 3.4], front: 'openings' },
    walls: [['stone', [0xb08a7c, 0xa77f72]], ['stone', [0x9a9894, 0x8a8885]], ['stone', [0xc0b49e, 0xb3a68f]]],
    trim: ['stone', [0x8c7a70, 0x77736d]],
    window: { kind: 'plate', share: [0.6, 0.7], height: 0.62, reveal: 0.12 },
    ...{ frames: [0x2b3033, 0x3a4543], top: 'plain', roofs: [GRAVEL], slates: [...COPPER, 0x5a6266, 0x4e5357] },
    roof: [['pyramid', 2], ['wedge', 1], ['lantern', 2], ['flat', 4]],
    masses: { foot: [22, 38], steps: [1, 3], inset: [3, 5], by: 0.5, slender: 1.2, corners: 'chamfer', cut: 6, cap: { steps: 2, high: 9, inset: 2.6 } },
  },
  crystal: {
    ...{ like: 'glass', often: 5, ages: [0, 28], heights: [60, 420], storey: 4.1, bay: [1.5, 1.8], ground: 9 },
    walls: [metal(0x6f8086, 0x5d7078), metal(0x8d9da2, 0x7f9095), metal(0x4d5f66, 0x42545c)],
    ...{ frames: [0x8a979c, 0x5c6a70, 0xaab2b4], roofs: [PALE, FELT], parapet: [4, 9], setbacks: 0 },
    masses: { foot: [18, 34], steps: [1, 3], inset: [2.5, 6], by: 0.62, slender: 1.3, corners: 'chamfer', cut: 5 },
  },
  needle: {
    ...{ like: 'glass', often: 2, ages: [0, 18], heights: [150, 480], storey: 4.4, bay: [2.2, 2.8] },
    walls: [metal(0x7f8d92, 0x93a0a4), ['stone', [0xc6beb0, 0xd3ccbe]], metal(0x5a5048, 0x6d6156)],
    ...{ frames: [0x9aa3a5, 0xc2bcae, 0x5a5048], roofs: [PALE], parapet: [6, 10], setbacks: 0 },
    masses: { foot: [18, 30], steps: [1, 1], inset: [3, 6], by: 0.3, plant: { every: 58, high: 9, top: false }, least: 10 },
  },
}); // prettier-ignore

const YEARS_OFF = 12; // how many years beside its own ages a kind may still be built

/**
 * Finds a kind of tower by age and height, at random among those that fit and each as often as it is built.
 *
 * @param {{ height: number, age: number }} house Metres and years.
 * @param {() => number} random Gives the next number from 0 to 1.
 * @param {Object<string, object>} [styles] The rows to choose from.
 * @returns {object} One of the rows; the nearest where none fits.
 */
export function towerStyle({ height, age }, random, styles = TOWER_STYLES) {
  const off = (value, [least, most]) => Math.max(least - value, value - most, 0),
    rows = Object.values(styles).map(row => [row, off(height, row.heights) / 40 + off(age, row.ages) / YEARS_OFF]),
    nearest = Math.min(...rows.map(([, far]) => far)),
    fitting = rows.filter(([, far]) => far <= nearest + 1e-6).map(([row]) => row);
  let left = random() * fitting.reduce((sum, { often = 1 }) => sum + often, 0);
  return fitting.find(({ often = 1 }) => (left -= often) <= 0) ?? fitting.at(-1);
}
