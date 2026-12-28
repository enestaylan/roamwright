/**
 * What hangs and stands along the corridors and in the halls of the houses, as rows of a room's `things`: each takes its places, `[x, z, yaw]` in the plan's
 * own metres.
 *
 * @module
 */
import { DRESSINGS } from 'roamwright/geometry/premises/room-dressing.js';
import { COMMON } from './notices.js';

const TODAY = DRESSINGS.today,
  ALONG = TODAY.findIndex(({ at }) => at === 'wall');
// What stands and hangs in the corridors of a university besides what every house has: notices, benches of three seats, pictures of the students' own.
const CORRIDORS = [
  { thing: 'noticeBoard', at: 'wall', in: 'ways', every: 11, up: 0.95, told: { wide: 2, texts: COMMON } },
  { thing: 'beamSeats', at: 'wall', in: 'ways', every: 8, lies: true, told: { count: 3 } },
  { thing: 'framedPicture', at: 'wall', in: 'ways', every: 8, joint: 'middle', up: 1.6, chance: 0.7, told: { wide: 0.7, high: 0.95 } },
  { thing: 'framedPicture', at: 'wall', in: ['office', 'meetingRoom'], every: 5, most: 2, joint: 'middle', up: 1.6, chance: 0.6, told: { wide: 0.6, high: 0.45 } }, // prettier-ignore
  { thing: 'pegRail', at: 'corner', in: ['office'], beside: 0.25, up: 1.65, most: 1, told: { wide: 0.6 } },
  { thing: 'pottedPlant', at: 'corner', in: 'ways', lies: true, beside: 0.02, most: 2, chance: 0.5, told: { wide: 0.5 } },
  { thing: 'pottedPlant', at: 'corner', in: ['office', 'meetingRoom', 'seminarRoom'], lies: true, beside: 0.02, most: 1, chance: 0.5, told: { wide: 0.4 } }, // prettier-ignore
];

const STRIP = { peep: [0.14, 0.95, 1.4], kick: 0.26, closer: true };

/** What a house's `style` says so that its rooms have what every room of a university has: switches, sockets, blinds, radiators, plates, detectors, signs. The
 *  plates say in the house's own language what a room is for. */
export const DRESSED = {
  // what is large before what is small, and after what belongs to the doors and windows
  dressing: [...TODAY.slice(0, ALONG), ...CORRIDORS, ...TODAY.slice(ALONG)],
  // by what is behind it: a strip of glass to see whether a class goes on, a plate where shoes push it open, slats where air has to come in
  doors: {
    ...Object.fromEntries(['classroom', 'seminarRoom', 'computerRoom', 'lectureRoom', 'laboratory', 'library'].map(use => [use, STRIP])),
    washroom: { grille: 0.3, closer: true },
    ...Object.fromEntries(['store', 'plant'].map(use => [use, { grille: 0.45, kick: 0.12, closer: true, handle: 'knob' }])),
    ways: { panes: [1, 2], foot: 0.26, kick: 0.24, closer: true, handle: 'pull' },
  },
  called: {
    classroom: 'Derslik',
    seminarRoom: 'Seminer Odası',
    computerRoom: 'Bilgisayar Laboratuvarı',
    laboratory: 'Laboratuvar',
    lectureRoom: 'Amfi',
    office: 'Öğretim Üyesi',
    waitingRoom: 'Bekleme',
    examinationRoom: 'Muayene Odası',
    meetingRoom: 'Toplantı Odası',
    washroom: 'Tuvalet',
    store: 'Depo',
    plant: 'Teknik Servis',
    library: 'Kitaplık',
    kitchen: 'Mutfak',
  },
};

/**
 * Hangs up notice boards with a house's own notices and those of any house. A board's middle is 0.11 m off the middle of its wall.
 *
 * @param {string[]} texts The house's own, their lines parted by `\n`.
 * @param {...number[]} places Each `[x, z, yaw]`, metres and radians.
 * @returns {object} A row for a room's `things`.
 */
export const board = (texts, ...places) => ({ thing: 'noticeBoard', wide: 2.4, y: 0.95, texts: [...texts, ...COMMON], places });
/**
 * Hangs up cabinets with a fire hose, each 0.11 m off the middle of its wall.
 *
 * @param {...number[]} places Each `[x, z, yaw]`, metres and radians.
 * @returns {object} A row for a room's `things`.
 */
export const hose = (...places) => ({ thing: 'hoseCabinet', y: 0.1, places });
/**
 * Sets benches of three seats on a beam, for who waits by a door, each 0.34 m off the middle of its wall.
 *
 * @param {...number[]} places Each `[x, z, yaw]`, metres and radians.
 * @returns {object} A row for a room's `things`.
 */
export const seats = (...places) => ({ thing: 'beamSeats', count: 3, places });
/**
 * Sets green plants, half a metre wide, into corners where nobody walks.
 *
 * @param {...number[]} places Each `[x, z, yaw]`, metres and radians.
 * @returns {object} A row for a room's `things`.
 */
export const pots = (...places) => ({ thing: 'pottedPlant', wide: 0.55, places });
/**
 * Hangs up tall framed pictures at the height of the eyes, each 0.03 m off its wall.
 *
 * @param {...number[]} places Each `[x, z, yaw]`, metres and radians.
 * @returns {object} A row for a room's `things`.
 */
export const picture = (...places) => ({ thing: 'framedPicture', wide: 0.9, high: 1.2, y: 1.7, places });

/**
 * Sets chairs round the middle of a table, each facing it.
 *
 * @param {string} thing The kind of chair.
 * @param {number[]} middle `[x, z]`, metres.
 * @param {number} many How many chairs.
 * @param {number} far Metres from the middle to each.
 * @param {object} [more={}] The chairs' own words, as `color`.
 * @returns {object} A row for a room's `things`.
 */
export const seated = (thing, [x, z], many, far, more = {}) => ({
  ...{ thing, ...more },
  places: Array.from({ length: many }, (_, i) => {
    const turn = ((i + 0.5) * 2 * Math.PI) / many;
    return [x + Math.sin(turn) * far, z + Math.cos(turn) * far, turn + Math.PI];
  }),
});

/**
 * Furnishes a place to work between two lectures: round tables, each with four chairs.
 *
 * @param {number} color The chairs' colour.
 * @param {...number[]} middles The tables' `[x, z]`, metres.
 * @returns {object[]} Rows for a room's `things`.
 */
export const studied = (color, ...middles) => [
  { thing: 'roundTable', wide: 1.1, places: middles },
  ...middles.map(middle => seated('shellChair', middle, 4, 0.86, { color })),
];

/**
 * Furnishes a place to sit and wait: a low round table with a plant's bowl or a paper on it, and tub chairs round it on a carpet.
 *
 * @param {number} color The chairs' colour.
 * @param {...number[]} middles The tables' `[x, z]`, metres.
 * @returns {object[]} Rows for a room's `things`.
 */
export const lounge = (color, ...middles) => [
  { thing: 'roundTable', wide: 0.7, high: 0.45, places: middles },
  { thing: 'papers', y: 0.45, places: middles.map(([x, z], i) => [x + 0.08, z - 0.06, i + 0.4]) },
  { thing: 'cup', y: 0.45, places: middles.map(([x, z]) => [x - 0.16, z + 0.14]) },
  ...middles.map(middle => seated('tubChair', middle, 3, 1.02, { cloth: color })),
];

/**
 * Sets the porter's desk of an entrance hall with what is on it and behind it: a screen, a telephone, papers and a cup of tea, a chair, a cabinet for the keys.
 *
 * @param {number[]} place `[x, z, yaw]`: its middle, and where who sits at it looks.
 * @param {object} [look={}] The desk's own words, as `color` and `wide`.
 * @returns {object[]} Rows for a room's `things`.
 */
export const porter = ([x, z, yaw], look = {}) => {
  const at = (u, v, turn = 0) => [x + u * Math.cos(yaw) + v * Math.sin(yaw), z - u * Math.sin(yaw) + v * Math.cos(yaw), yaw + turn];
  return [
    { thing: 'receptionDesk', ...look, places: [at(0, 0)] },
    { thing: 'monitor', y: 0.74, places: [at(-0.45, 0.02, Math.PI - 0.2)] },
    { thing: 'keyboard', y: 0.74, places: [at(-0.4, -0.24, Math.PI)] },
    { thing: 'deskPhone', y: 0.74, places: [at(0.55, -0.1, Math.PI + 0.3)] },
    { thing: 'papers', y: 0.74, places: [at(0.12, -0.18, 0.2)] },
    { thing: 'cup', y: 0.74, places: [at(0.3, 0.05)] },
    { thing: 'swivelChair', places: [at(-0.1, -0.85, 0.35)] },
    { thing: 'filingCabinet', places: [at(0.95, -1.3)] },
  ];
};
