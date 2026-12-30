/**
 * The mosque and its grounds, measured from the middle of the prayer hall. The long axis points towards Mecca.
 * @module
 */
import { gradeBeside } from 'roamwright/geometry/ground/ground-heights.js';
import { turnedAbout } from 'roamwright/math/plane/turned.js';

/** Centre of the hall on the map, floor height and turn of the whole precinct. */
export const SITE = { at: [1034.25, -1792.04], y: -95.6, turn: 0.3904 };

/** A point of the grounds in campus metres. */
export const onMap = turnedAbout(...SITE.at, SITE.turn);

// The raster falls by fourteen metres across what is a single level from the north porch through the court to the hall.
/** The court, the yard by the washing wing and the garden on the far side of the drive. */
export const TERRACE = {
  points: [[-25, -85], [-25, -23], [-19, -13], [-19, 19], [19, 19], [19, -3], [43, -29], [94, -29], [94, -56], [42, -56], [25, -63], [25, -85]].map(([x, z]) => onMap(x, z)), // prettier-ignore
  y: SITE.y,
  blend: 22,
  bank: 2,
};

/** Along each bed and up the slanting path from the west end of the gallery, in the hall's frame. */
export const acrossBeds = -Math.PI / 4,
  garden = turnedAbout(-24, -47, acrossBeds);

const FOOT = 20,
  CLIMB = 0.04; // the rise of the bank above the gallery is estimated
/**
 * @param {number} up Metres up the path from the gallery.
 * @returns {number} Height of the foot of a seat or lamp above the hall floor in metres.
 */
export const rise = up => Math.max(0, up - FOOT) * CLIMB;

/**
 * The rising lawn on the building page and on campus.
 * @param {object} o
 * @param {number} o.FLOOR Hall floor height in metres.
 * @param {Function} [o.put=turnedAbout(0, 0, SITE.turn)] From plan metres to world metres, turned about the origin on the building page.
 * @returns {object} The grass and its grade for the ground. The trees stand separately.
 */
export function grounds({ FLOOR, put = turnedAbout(0, 0, SITE.turn) }) {
  const at = (along, up) => put(...garden(along, up)),
    points = [at(-12, 6), at(-19, 45), at(-18, 79), at(-8, 94), at(26, 95), at(30, 67), at(25, 24), at(7, 6)],
    wall = [at(0, FOOT), at(20, FOOT)],
    y = gradeBeside({
      wall,
      axis: 0,
      side: 1,
      foot: wall.map(([x]) => [x, FLOOR]),
      climb: CLIMB * Math.cos(SITE.turn + acrossBeds),
    });
  return {
    areas: [{ points, surface: 'grass', colour: 0x829150, wear: 0.22 }],
    grades: [{ points, y, blend: 13 }],
    greens: [],
  };
}

/** The west garden in campus coordinates. */
export const west = grounds({ FLOOR: SITE.y, put: onMap });
