/**
 * The way of red slabs between A, MA and the platform before V: it falls from the south-west door of A to MA's ground floor and runs on at the foot of the platform's wall (south-middle/50, 65).
 * @module
 */
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';

const FALLS = [[38, 8.55], [47, 7.7], [65, 5.7], [75, 5.15], [104, 5.1]]; // prettier-ignore

/** @param {number} x Metres east on the map. @returns {number} The height of the way there. */
export const slotHeight = x =>
  FALLS.slice(1).reduce((y, [to, foot], i) => {
    const [from, head] = FALLS[i];
    return x < from ? y : head + (foot - head) * Math.min(1, (x - from) / (to - from));
  }, FALLS[0][1]);

/** The way itself, as a line of the map. */
export const SLOT_WAY = '3.5,205.2 38.9,208 46.9,212.2 65,213 75,213.6 88,214.1 97.5,208.5 103.6,201.5 104,197.4 100.4,197.2';
/** Its height at each of its corners between the doors at its ends, as `gradeWays` takes them, `{ x, z, y }`. */
export const SLOT_PINS = read(SLOT_WAY)
  .slice(1, -2)
  .map(([x, z]) => ({ x, z, y: slotHeight(x) }));

/** The land between the walls, held at the way's height, under the platform too. */
export const SLOT = {
  points: read('46,196 100.5,200.5 103,203 98,209.5 97,217 60.6,215.6 60.2,217.6 46,214.6'),
  y: slotHeight,
  firm: true,
  blend: 5,
};
