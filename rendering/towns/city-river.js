/**
 * The river of a town of today: its water with the sky and the town mirrored in it, and the walls and the ground on both its banks.
 *
 * ```js
 * const uniforms = cityUniforms(),
 *   river = createCityRiver({
 *     renderer,
 *     scene,
 *     camera,
 *     group: scene,
 *     material: createCityMaterial(uniforms),
 *     bounds: quarterBounds(planQuarter({ seed: 7 }).plan),
 *   });
 * river.draw(seconds); // each frame
 * ```
 *
 * @level world
 * @need the river of a town of today, with the town mirrored in it
 * @module
 */

import { buildEmbankment } from '../../geometry/towns/city-embankment.js';
import { CityFaces, SURFACE } from '../../geometry/builder/city-surface.js';
import { C } from '../../geometry/builder/primitives.js';
import { cityMesh } from './city-mesh.js';
import { createCityWater } from './city-water.js';

const CELL = 48; // metres a side of the squares the mirror asks whether the river shows in

/**
 * Lays a river, both its walls and the ground of the rest of the town.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer The renderer.
 * @param {THREE.Scene} options.scene The scene the water mirrors.
 * @param {THREE.Camera} options.camera The viewer's.
 * @param {THREE.Object3D} options.group Where it is added.
 * @param {THREE.Material} options.material The town's own (`createCityMaterial`).
 * @param {import('../../geometry/towns/city-skyline.js').QuarterBounds} options.bounds Where the quarter ends (`quarterBounds`).
 * @param {number} [options.level=-4.2] How high the water stands against the streets, metres.
 * @param {number} [options.wide=190] How broad the river is, metres.
 * @param {number[]} [options.stairs=[]] The x at which stairs lead down to the water from the quay, each on towards greater x, metres.
 * @param {number[][]} [options.fended=[]] Stretches of the quay, `[from, to]` in x, before which boats lie.
 * @param {number[][]} [options.gaps=[]] Stretches of both banks, `[from, to]` in x, without a railing, where a bridge lands.
 * @param {THREE.WebGLRenderTarget | (() => THREE.WebGLRenderTarget | null)} [options.matchTarget] What the scene itself is drawn into (`world.picture.post.sceneRT`): the mirror
 *   is then of its kind, and the card builds the town's large programs once and not once for each, which a first visit waits seconds for.
 * @returns {{ level: number, wide: number, edge: number, wakes: object, light: (hour: { sun: THREE.Vector3, colour: THREE.Color, horizon: number[], zenith: number[], rain: number }) => void,
 *   draw: (seconds: number) => void }} `wakes`: what follows a hull's wake (`createCityFerry` takes the whole river); `light` gives the water the hour's sky, `draw` its mirror, each frame.
 */
export function createCityRiver({
  renderer,
  scene,
  camera,
  group,
  material,
  bounds: { x0, x1, edge, back },
  level = -4.2,
  wide = 190,
  stairs = [],
  fended = [],
  gaps = [],
  matchTarget = null,
}) {
  const faces = new CityFaces(),
    far = 1500,
    bank = edge + wide;
  const along = x => x - (x0 - 60);
  buildEmbankment(faces, [x0 - 60, edge], [x1 + 60, edge], {
    level,
    stairs: stairs.map(along),
    fended: fended.map(reach => reach.map(along)),
    gaps: gaps.map(reach => reach.map(along)),
  });
  buildEmbankment(faces, [-far, edge], [x0 - 60, edge], { level, railed: false });
  buildEmbankment(faces, [x1 + 60, edge], [far, edge], { level, railed: false });
  buildEmbankment(faces, [far, bank], [-far, bank], { level, railed: false, gaps: gaps.map(([from, to]) => [far - to, far - from]) });
  // the ground of the rest of the town
  const ground = (ax, az, bx, bz, y = -0.02) => {
    const corners = [
      [ax, y, bz],
      [bx, y, bz],
      [ax, y, az],
      [bx, y, az],
    ];
    faces.ground(
      corners,
      corners.map(([x, , z]) => [x, z]),
    );
  };
  faces.use(SURFACE.asphalt, C(0x5b5a57), 0.6, 0);
  ground(-far, bank, far, bank + far);
  ground(-far, back - far, far, back);
  ground(-far, back, x0, edge);
  ground(x1, back, far, edge);
  group.add(cityMesh(faces, material));

  const water = createCityWater({
    ...{ renderer, scene, camera, group, level },
    rect: { x0: -far, z0: edge - 1, x1: far, z1: bank + 1 },
    cell: CELL,
    reach: { near: 25, over: 28 - level },
    matchTarget,
  });
  return { level, wide, edge, wakes: water.wakes, light: water.light, draw: water.draw };
}
