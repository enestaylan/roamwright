/**
 * What hangs and stands along the corridors and in the halls of the houses, as rows of a room's `things`: each takes its places, `[x, z, yaw]` in the plan's
 * own metres.
 *
 * @module
 */
import { COMMON } from './notices.js';

/** What a house's `style` says so that its rooms have what every room of a university has: switches, sockets, blinds, radiators, plates, detectors, signs. The
 *  plates say in the house's own language what a room is for. */
export const DRESSED = {
  dressing: 'today',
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
export const hose = (...places) => ({ thing: 'hoseCabinet', y: 0.7, places });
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
