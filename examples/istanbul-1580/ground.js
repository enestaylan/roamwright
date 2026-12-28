/** The hill of Galata with the ditch dug before its wall, and the lands across the water. */
import { createHeightfieldMesh } from 'roamwright/geometry/land/heightfield.js';
import { lerp, sstep } from 'roamwright/math/numbers/scalar.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { createOpenGroundMaterial } from 'roamwright/rendering/land/open-ground.js';
import { createGalataGround } from '../galata-ground/ground.js';
import { DITCH, SEA_WALL, WALL } from './place.js';

/** Metres of the near land's side: beyond it the ground is laid in broad cells. */
export const SIZE = 900;
const hill = createGalataGround({ keeps: () => false }),
  TOWN = [...WALL.line, ...SEA_WALL.line.slice(1, -1).reverse()],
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
    mesh = createHeightfieldMesh({
      size: FAR.side,
      segs: FAR.cells,
      heightAt: (x, z) =>
        hill.heightAt(x + FAR.x, z + FAR.z) - (Math.max(Math.abs(x + FAR.x), Math.abs(z + FAR.z)) < reach ? FAR.under : 0),
      colorAt(x, y, z, up, out) {
        const green = 0.5 + 0.5 * Math.sin((x + FAR.x) * 0.021) * Math.cos((z + FAR.z) * 0.017);
        out.setRGB(0.2 + green * 0.05, 0.21 + green * 0.03, 0.1 + green * 0.02);
      },
      material: createOpenGroundMaterial(),
    });
  mesh.position.set(FAR.x, 0, FAR.z);
  parent.add(mesh);
  return mesh;
}
