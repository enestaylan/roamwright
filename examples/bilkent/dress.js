/**
 * What hangs and stands along the corridors and in the halls of the houses, as rows of a room's `things`: each takes its places, `[x, z, yaw]` in the plan's
 * own metres.
 *
 * @module
 */
import { COMMON } from './notices.js';

/** A notice board with a house's own `texts` and those of any house, 0.11 m off the middle of its wall. */
export const board = (texts, ...places) => ({ thing: 'noticeBoard', wide: 2.4, y: 0.95, texts: [...texts, ...COMMON], places });
/** The cabinet with the fire hose, 0.11 m off the middle of its wall. */
export const hose = (...places) => ({ thing: 'hoseCabinet', y: 0.7, places });
/** Three seats on a beam, 0.34 m off the middle of their wall. */
export const seats = (...places) => ({ thing: 'beamSeats', count: 3, places });
/** Plants in pots. */
export const pots = (...places) => ({ thing: 'pottedPlant', wide: 0.55, places });
/** Tall framed pictures. */
export const picture = (...places) => ({ thing: 'framedPicture', wide: 0.9, high: 1.2, y: 1.7, places });

/**
 * Chairs round the middle of a table, each facing it.
 *
 * @param {string} thing The kind of chair.
 * @param {number[]} middle `[x, z]`
 * @param {number} many
 * @param {number} far Metres from the middle.
 * @param {object} [more] The chairs' own words.
 */
export const seated = (thing, [x, z], many, far, more) => ({
  ...{ thing, ...more },
  places: Array.from({ length: many }, (_, i) => {
    const turn = ((i + 0.5) * 2 * Math.PI) / many;
    return [x + Math.sin(turn) * far, z + Math.cos(turn) * far, turn + Math.PI];
  }),
});

/** Where one works between two lectures: round tables, each with four chairs of a colour. */
export const studied = (color, ...middles) => [
  { thing: 'roundTable', wide: 1.1, places: middles },
  ...middles.map(middle => seated('shellChair', middle, 4, 0.86, { color })),
];
