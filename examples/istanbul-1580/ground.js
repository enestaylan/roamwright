/** The hill of Galata with the ditch dug before its wall, and the lands across the water. */
import { createHeightfieldMesh } from 'roamwright/geometry/land/heightfield.js';
import { createNoise } from 'roamwright/math/numbers/noise.js';
import { lerp, sstep } from 'roamwright/math/numbers/scalar.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { createOpenGroundMaterial } from 'roamwright/rendering/land/open-ground.js';
import { createGalataGround } from '../galata-ground/ground.js';
import { DITCH, OLD_CITY, SEA_WALL, seed, WALL } from './place.js';

/** Metres of the near land's side: beyond it the ground is laid in broad cells. */
export const SIZE = 900;
/** The outline of the town of Galata, along its walls. */
export const TOWN = [...WALL.line, ...SEA_WALL.line.slice(1, -1).reverse()];
const hill = createGalataGround({ keeps: () => false }),
  BEACH = { out: -12, in: 13, deep: -3.2 }, // metres from the water's edge, and its depth out there
  FAR = { side: 6400, x: 650, z: 400, cells: 320, under: 6 };

// The wall's stretches: where each begins, its way, and one over its length squared.
const STRETCHES = WALL.line.slice(1).map(([bx, bz], i) => {
  const [ax, az] = WALL.line[i],
    [dx, dz] = [bx - ax, bz - az];
  return { ax, az, dx, dz, per: 1 / (dx * dx + dz * dz) };
});
function fromWall(x, z) {
  let least = Infinity;
  for (const { ax, az, dx, dz, per } of STRETCHES) {
    const share = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) * per)),
      [east, south] = [x - ax - dx * share, z - az - dz * share];
    least = Math.min(least, east * east + south * south);
  }
  return Math.sqrt(least);
}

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
/** Metres from the water's edge, less than 0 in it. @type {(x: number, z: number) => number} */
export const shoreAt = hill.shoreAt;

/**
 * A line beside the Golden Horn, from the one x to the other.
 *
 * @param {[number, number]} span Metres to the east, from and to.
 * @param {number} away Metres from the water's edge, less than 0 out on it.
 * @param {{ isNorth?: boolean, every?: number }} [how] Along Galata's shore, not the old city's; and metres from one point to the next.
 * @returns {number[][]} `[x, z]`.
 */
export function shoreLine([west, east], away, { isNorth = false, every = 40 } = {}) {
  const line = [],
    step = isNorth ? -3 : 3;
  for (let x = west; x <= east; x += every) {
    let z = x < -1000 ? -400 : 560;
    for (let tries = 0; tries < 400 && shoreAt(x, z) < away; tries++) z += step;
    line.push([x, z]);
  }
  return line;
}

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
    const shore = hill.shoreAt(x, z); // a beach where the quays of today are
    return shore > BEACH.in ? height : lerp(BEACH.deep, 1.5, sstep(BEACH.out, BEACH.in, shore));
  }
  const out = fromWall(x, z) - WALL.thick / 2;
  if (out < from || out > from + wide || insidePolygon(TOWN, x, z)) return height;
  return height - deep * sstep(from, from + 3, out) * (1 - sstep(from + wide - 4, from + wide, out));
}

/**
 * Lays what lies beyond the near land: Pera, the old city, and Asia in the haze.
 *
 * @param {import('three').Object3D} parent
 * @returns {import('three').Mesh}
 */
export function layFarLands(parent) {
  const reach = SIZE / 2 - 40,
    { fbm, vnoise } = createNoise(seed),
    isOverTheHorn = (x, z) => z > 600 + Math.min(0, x + 900) * 1.03 && x > -2700 && x < 1100,
    mesh = createHeightfieldMesh({
      size: FAR.side,
      segs: FAR.cells,
      heightAt: (x, z) =>
        hill.heightAt(x + FAR.x, z + FAR.z) - (Math.max(Math.abs(x + FAR.x), Math.abs(z + FAR.z)) < reach ? FAR.under : 0),
      colorAt(x, y, z, up, out) {
        const [east, south] = [x + FAR.x, z + FAR.z],
          thick = sstep(0.42, 0.62, fbm(east * 0.006, south * 0.006, 4, 5)); // scrub and woods over dry grass, and fields between
        if (insidePolygon(OLD_CITY.park, east, south)) return out.setRGB(0.11 + 0.04 * thick, 0.14 + 0.03 * thick, 0.06);
        if (isOverTheHorn(east, south)) {
          const garden = sstep(0.45, 0.7, vnoise(east / 55, south / 55, 3)); // trodden earth in the lanes, and yards with something in them
          return out.setRGB(lerp(0.27, 0.15, garden), lerp(0.225, 0.17, garden), lerp(0.155, 0.075, garden));
        }
        const field = vnoise(Math.floor(east / 90), Math.floor(south / 130), 9) - 0.5;
        return out.setRGB(lerp(0.27, 0.12, thick) + field * 0.07, lerp(0.24, 0.15, thick) + field * 0.04, lerp(0.125, 0.065, thick));
      },
      material: createOpenGroundMaterial(),
    });
  mesh.position.set(FAR.x, 0, FAR.z);
  parent.add(mesh);
  return mesh;
}
