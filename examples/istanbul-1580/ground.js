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

/**
 * How far a point is from the wall's line.
 *
 * @param {number} x Metres to the east.
 * @param {number} z Metres to the south.
 * @returns {number} Metres, less than 0 inside the town.
 */
export function outsideWall(x, z) {
  let least = Infinity;
  for (let i = 1; i < WALL.line.length; i++) {
    const [ax, az] = WALL.line[i - 1],
      [dx, dz] = [WALL.line[i][0] - ax, WALL.line[i][1] - az],
      share = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    least = Math.min(least, Math.hypot(x - ax - dx * share, z - az - dz * share));
  }
  return insidePolygon(TOWN, x, z) ? -least : least;
}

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
  const out = outsideWall(x, z) - WALL.thick / 2;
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
