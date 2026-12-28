/** The hill of Galata with the ditch dug before its wall, and the lands across the water. */
import { createHeightfieldMesh } from 'roamwright/geometry/land/heightfield.js';
import { sstep } from 'roamwright/math/numbers/scalar.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { createOpenGroundMaterial } from 'roamwright/rendering/land/open-ground.js';
import { createGalataGround } from '../galata-ground/ground.js';
import { DITCH, WALL } from './place.js';

export const SIZE = 900; // metres of the near land's side
const hill = createGalataGround({ keeps: () => false }),
  TOWN = [...WALL.line, [-352, 620], [352, 620]],
  FAR = { side: 6400, x: 650, z: 400, cells: 320, under: 6 };

/** Metres from the wall's line, less than 0 inside the town. */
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

export const isInTown = (x, z) => outsideWall(x, z) < -4 && hill.shoreAt(x, z) > 9;
export const shoreAt = hill.shoreAt;

/** The ground, metres over the sea. */
export function heightAt(x, z) {
  const { from, wide, deep } = DITCH,
    height = hill.heightAt(x, z);
  if (height < 1) return height;
  const out = outsideWall(x, z) - WALL.thick / 2;
  return height - deep * sstep(from, from + 3, out) * (1 - sstep(from + wide - 4, from + wide, out));
}

/** What lies beyond the near land: Pera, the old city, and Asia in the haze. */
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
