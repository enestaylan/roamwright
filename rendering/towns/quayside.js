/**
 * A town's edge on the water, drawn: the quay's wall with what boats lie at, walls of ramps and terraces behind it, and a landing hall with its floats before it. What it is built of are
 * `buildQuay` and `buildFerryHall`; this puts them in the world and says where one can walk.
 *
 * ```js
 * const uniforms = cityUniforms(),
 *   drawn = { group: scene, material: createCityMaterial(uniforms), glass: createCityGlass(cityGlassUniforms(uniforms, null)) },
 *   line = [[-60, 0], [60, 0]], // the land to the left of who walks along it
 *   at = { x: 0, y: 0, z: 2.4, up: 1.1, ax: 1, az: 0, nx: 0, nz: 1 };
 * const { decks } = createQuayside({ ...drawn, quay: { line, y: 1.1 } }); // a bare quay
 * createQuayside({ ...drawn, quay: { line, y: 1.1, tyres: 4.5 }, landing: { at, form: FERRY_HALLS.hall, gap: 2.4 } }); // boats and a hall
 * createQuayside({ ...drawn, walls: [{ line: [[60, 0], [60, -40]], y: 6, foot: 1.1, open: [[4, 9]] }] }); // the wall of a ramp
 * ```
 *
 * @level place
 * @need a quay with bollards and tyres, a ferry's landing before it and the walls behind it
 * @module
 */
import { CityFaces } from '../../geometry/builder/city-surface.js';
import { buildQuay } from '../../geometry/towns/city-embankment.js';
import { buildFerryHall } from '../../geometry/towns/ferry-hall.js';
import { cityMesh } from './city-mesh.js';

/**
 * @param {object} o
 * @param {import('three').Object3D} o.group What it joins. @param {import('three').Material} o.material `createCityMaterial`. @param {import('three').Material} o.glass `createCityGlass`.
 * @param {{ line: number[][], y: number } & object} [o.quay] Its edge, the land to the left of who walks along it, how high it lies over the water (which is at 0), and what else `buildQuay`
 *   takes: `bollards`, `tyres`, `railed`.
 * @param {{ at: object, form?: object, gap?: number } | null} [o.landing=null] A hall, as `buildFerryHall` takes it.
 * @param {{ line: number[][], y: number, foot: number, open?: number[][] }[]} [o.walls=[]] Walls of what lies higher behind it: the height of their head and of their foot, and where they are open.
 * @returns {{ decks: object[], meshes: object[] }} `decks`: floors one can stand on, for a space's `decks`.
 */
export function createQuayside({ group, material, glass, quay, landing = null, walls = [] }) {
  const [faces, panes] = [new CityFaces(), new CityFaces({ panes: true })],
    { decks } = landing ? buildFerryHall(faces, panes, landing.at, landing.form, { gap: landing.gap }) : { decks: [] };
  if (quay) buildQuay(faces, quay.line, { railed: false, bollards: 9, level: -quay.y, ...quay });
  for (const { line, foot, ...wall } of walls) buildQuay(faces, line, { moored: false, level: foot - wall.y, ...wall });
  const meshes = [
    [faces, material],
    [panes, glass],
  ]
    .filter(([{ faces: count }]) => count)
    .map(([built, stuff]) => cityMesh(built, stuff));
  group.add(...meshes);
  return { decks, meshes };
}
