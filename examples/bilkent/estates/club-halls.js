/**
 * What stands on the ground of the sports club (`club.js`), built: a worker's work.
 * @module
 */
import { C } from 'roamwright/geometry/builder/primitives.js';
import { CityFaces, SIDE, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { buildParasol } from 'roamwright/geometry/towns/parasol.js';
import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
import { bareLand } from '../levels.js';
import { clubParasols, clubThings } from './club.js';
import { buildEstateCourts } from './courts.js';

const CLOTHS = [[[0.24, 0.235, 0.23]], [[0.62, 0.58, 0.5]]], // prettier-ignore
  TURN = 0.4; // of the rows on the terrace

// Two loungers under a parasol, their heads raised.
function loungers(faces, { x, z }) {
  const [ux, uz] = [Math.cos(TURN), Math.sin(TURN)];
  faces.place({ x, y: bareLand(x, z), z, ax: ux, az: uz, nx: -uz, nz: ux });
  faces.use(SURFACE.paint, C(0xe8e4da), 0.3);
  for (const side of [-1, 1]) {
    const u = side * 0.75;
    faces.slab([u - 0.32, u + 0.32], [0.24, 0.32], [-0.6, 1.1], SIDE.all);
    faces.face([[u + 0.32, 0.32, -0.6], [u - 0.32, 0.32, -0.6], [u + 0.32, 0.72, -1.1], [u - 0.32, 0.72, -1.1]]); // prettier-ignore
    faces.face([[u - 0.32, 0.32, -0.6], [u + 0.32, 0.32, -0.6], [u - 0.32, 0.72, -1.1], [u + 0.32, 0.72, -1.1]]); // prettier-ignore
  }
}

/** @returns {{ walls: { near: object, far: object, x: number, z: number }[], solids: object[], meshes: { panels: object[], nets: object[] } }} As `estateWalls` gives its walls: the halls and roofs of the cars, the terrace and what stands on the courts, whose `meshes` are for `createWireMesh`. */
export function clubHalls() {
  const built = new CityFaces(),
    [near, far] = [new CityFaces(), new CityFaces()],
    solids = [];
  for (const thing of clubThings()) {
    const { x, z, ax, az, long, wide } = thing,
      y = bareLand(x, z);
    buildFitting(built, { ...thing, y });
    if (!wide) continue;
    const at = (u, out) => [x + ax * u - az * out, z + az * u + ax * out],
      [half, broad] = [long / 2, wide / 2];
    solids.push({ points: [at(-half, -broad), at(half, -broad), at(half, broad), at(-half, broad)], y0: y - 2, y1: y + 6 });
  }
  const courts = buildEstateCourts(built, bareLand);
  solids.push(...courts.solids);
  const parasols = clubParasols();
  for (const place of parasols) {
    const cloth = { x: place.x, y: bareLand(place.x, place.z), z: place.z, turn: TURN, sides: 4, reach: 1.9, colours: CLOTHS[place.pick < 0.35 ? 0 : 1], pole: 'metal' }; // prettier-ignore
    buildParasol(near, cloth);
    buildParasol(far, { ...cloth, isPlain: true });
    loungers(near, place);
    loungers(far, place);
  }
  const hall = built.parts(),
    middle = { x: 1222, z: -1500 };
  return {
    walls: [
      { near: hall, far: hall, x: 1190, z: -1620 },
      { near: near.parts(), far: far.parts(), ...middle },
    ],
    solids,
    meshes: { panels: courts.panels, nets: courts.nets },
  };
}
