/**
 * The mosque and its grounds, measured from the middle of the prayer hall. The long axis points towards Mecca.
 * @module
 */
import { turnedAbout } from 'roamwright/math/plane/turned.js';

/** Centre of the hall on the map, floor height and turn of the whole precinct. */
export const SITE = { at: [1034.25, -1792.04], y: -95.6, turn: 0.3904 };

/** A point of the grounds in campus metres. */
export const onMap = turnedAbout(...SITE.at, SITE.turn);

// The raster falls by fourteen metres across what is a single level from the north porch through the court to the hall.
/** The level of the forecourt, the terrace towards the garden and the yard by the washing wing. */
export const TERRACE = {
  points: [[-25, -85], [-25, -23], [-19, -13], [-19, 19], [19, 19], [19, -3], [43, -29], [43, -41], [25, -58], [25, -85]].map(([x, z]) => onMap(x, z)), // prettier-ignore
  y: SITE.y,
  blend: 22,
  bank: 2,
};
