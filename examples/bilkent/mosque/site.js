/**
 * The mosque and its grounds, measured from the middle of the prayer hall. The long axis points towards Mecca.
 * @module
 */
import { risingLawn } from 'roamwright/geometry/ground/ground-heights.js';
import { turnedAbout } from 'roamwright/math/plane/turned.js';
import { LAWN, NORTH_EDGE } from '../data/mosque-garden.js';

/** Centre of the hall on the map, floor height and turn of the whole precinct. */
export const SITE = { at: [1034.25, -1792.04], y: -95.6, turn: 0.3904 };

/** A point of the grounds in campus metres. */
export const onMap = turnedAbout(...SITE.at, SITE.turn);

// The raster falls by fourteen metres across what is a single level from the north porch through the court to the hall.
/** The forecourt, the court, the yard by the washing wing and the founder's garden. */
export const TERRACE = {
  points: [...NORTH_EDGE.map(([x, z]) => [x, z - 1.2]), [50, -76], [56, -66], [94, -60], [94, -29], [43, -29], [19, -3], [19, 19], [-19, 19], [-19, -13], [-25, -23], [-26, -52], [-33.6, -64]].map(([x, z]) => onMap(x, z)), // prettier-ignore
  y: SITE.y,
  blend: 22,
  bank: 2,
};

/** Along each bed and up the slanting path from the west end of the gallery, in the hall's frame. */
export const acrossBeds = -Math.PI / 4,
  garden = turnedAbout(-24, -47, acrossBeds);

/**
 * @param {number} up Metres up the path from the gallery.
 * @returns {number} Height of the foot of a seat or lamp above the hall floor in metres.
 */
export const rise = up => Math.max(0, up - LAWN.foot[0][1]) * LAWN.climb;

/**
 * The rising lawn on the building page and on campus.
 * @param {object} o
 * @param {number} o.FLOOR Hall floor height in metres.
 * @param {Function} [o.put=turnedAbout(0, 0, SITE.turn)] From plan metres to world metres, turned about the origin on the building page.
 * @returns {object} The grass and its grade for the ground. The trees stand separately.
 */
export function grounds({ FLOOR, put = turnedAbout(0, 0, SITE.turn) }) {
  const at = ([along, up]) => put(...garden(along, up));
  return { ...risingLawn({ ...LAWN, outline: LAWN.outline.map(at), foot: LAWN.foot.map(at), y: FLOOR }), greens: [] };
}

/** The west garden in campus coordinates. */
export const west = grounds({ FLOOR: SITE.y, put: onMap });
