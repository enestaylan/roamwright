/** The hill of Galata with the ditch dug before its wall, and the lands across the water. */
import { lineDistance } from 'roamwright/geometry/ground/path-field.js';
import { lerp, sstep } from 'roamwright/math/numbers/scalar.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { layFarLand } from 'roamwright/rendering/land/far-land.js';
import { createGalataGround } from '../galata-ground/ground.js';
import { DITCH, OLD_CITY, SEA_WALL, seed, WALL } from './place.js';

/** Metres of the near land's side: beyond it the ground is laid in broad cells. */
export const SIZE = 900;
/** The outline of the town of Galata, along its walls. */
export const TOWN = [...WALL.line, ...SEA_WALL.line.slice(1, -1).reverse()];
const hill = createGalataGround({ keeps: () => false }),
  BEACH = { out: -12, in: 13, deep: -3.2, drop: [-10, -170, 17] }, // metres from the water's edge, its depth out there, and how far beyond that the bed falls away
  // the colours in linear RGB
  FAR = {
    ...{ size: 6400, middle: [650, 400], cells: 320, under: 6 },
    tones: { open: [0.27, 0.24, 0.125], grown: [0.12, 0.15, 0.065], every: 167, fields: [90, 130] }, // scrub and woods over dry grass, and fields between
    zones: [
      { points: OLD_CITY.park, open: [0.11, 0.14, 0.06], grown: [0.15, 0.17, 0.06], every: 167 },
      // the old city: trodden earth in the lanes, and yards with something in them
      { points: [[-2700, -1254], [-900, 600], [1100, 600], [1100, 3600], [-2700, 3600]], open: [0.27, 0.225, 0.155], grown: [0.15, 0.17, 0.075], every: 55, soft: [0.45, 0.7], octaves: 1 },
    ], // prettier-ignore
  };

const fromWall = (x, z) => lineDistance(WALL.line, x, z);

/**
 * How far a point is from the wall's line.
 *
 * @param {number} x Metres to the east.
 * @param {number} z Metres to the south.
 * @returns {number} Metres, less than 0 inside the town.
 */
export const outsideWall = (x, z) => (insidePolygon(TOWN, x, z) ? -1 : 1) * fromWall(x, z);

/** Whether a house may stand at a point: inside the wall, and dry. @type {(x: number, z: number) => boolean} */
export const isInTown = (x, z) => outsideWall(x, z) < -4 && hill.shoreAt(x, z) > 19;
/** The hill as it is without the ditch, and the lands about it. @type {(x: number, z: number) => number} */
export const landAt = hill.heightAt;
// Where a pier of today runs out, the old shore went straight on: from the west to the east of it, and how far it reaches.
const PIER = { line: [[190, 436], [238, 411]], to: 560 }; // prettier-ignore

/**
 * How far a point is from the water's edge.
 *
 * @param {number} x Metres to the east.
 * @param {number} z Metres to the south.
 * @returns {number} Metres, less than 0 in the water.
 */
export function shoreAt(x, z) {
  const shore = hill.shoreAt(x, z),
    [[west, from], [east, to]] = PIER.line;
  if (x < west || x > east || z > PIER.to) return shore;
  return Math.min(shore, lerp(from, to, (x - west) / (east - west)) - z);
}

/**
 * A place out on the Golden Horn.
 *
 * @param {number} x Metres to the east.
 * @returns {number} Metres to the south.
 */
export const OUT_ON_THE_HORN = x => (x < -1000 ? -400 : 560);

/** How much deeper the bed of the sea lies than the hill's own data say, out from the shore. @type {(shore: number) => number} */
const fallen = shore => BEACH.drop[2] * (1 - sstep(BEACH.drop[1], BEACH.drop[0], shore));

/**
 * The ground: the hill with the ditch dug into it.
 *
 * @param {number} x Metres to the east.
 * @param {number} z Metres to the south.
 * @returns {number} Metres over the sea.
 */
export function heightAt(x, z) {
  const { from, wide, deep } = DITCH,
    height = hill.heightAt(x, z) - 6 * sstep(424, 434, z) * (1 - sstep(520, 560, z)) * sstep(150, 186, x) * (1 - sstep(250, 270, x)); // the pier of today was not there
  if (height < 1.6) {
    const shore = shoreAt(x, z); // a beach where the quays of today are
    return shore > BEACH.in ? height : lerp(BEACH.deep, 1.5, sstep(BEACH.out, BEACH.in, shore)) - fallen(shore);
  }
  const out = fromWall(x, z) - WALL.thick / 2;
  if (out < from || out > from + wide || insidePolygon(TOWN, x, z)) return height;
  return height - deep * sstep(from, from + 3, out) * (1 - sstep(from + wide - 4, from + wide, out));
}

// the far lands, their sea bed as deep as the near one's, or the edge between the two shows from the air
function landAndBed(x, z) {
  const shore = shoreAt(x, z);
  return shore < BEACH.out ? BEACH.deep - fallen(shore) : landAt(x, z);
}

/**
 * Lays what lies beyond the near land: Pera, the old city, and Asia in the haze. It lies under the near land but for the last cell of it, so that the two
 * meet at the edge and nothing of it shows on the quay.
 *
 * @param {import('three').Object3D} parent
 * @returns {import('three').Mesh}
 */
export const layFarLands = parent => layFarLand({ parent, heightAt: landAndBed, near: SIZE / 2 - FAR.size / FAR.cells, ...FAR, seed });
