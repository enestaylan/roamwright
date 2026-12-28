/**
 * The land of a world laid out in areas (`layGround`): a square, a campus, a park or a town's streets, with its levels, its steps and its basins, in place of
 * the green valley a world has of itself.
 *
 * ```js
 * import { createWorld } from 'roamwright/rendering/world/world.js';
 * import { createLaidLand } from 'roamwright/rendering/world/laid-land.js';
 *
 * await createWorld({
 *   name: 'The square',
 *   land: given =>
 *     createLaidLand({
 *       ...given,
 *       size: 192,
 *       heightAt: (x, z) => z * 0.02,
 *       areas: [{ points: [[-20, -20], [-20, 20], [20, 20], [20, -20]], y: 0, surface: 'setts', colour: 0x9a948a, edge: { width: 0.3 } }],
 *     }),
 * });
 * ```
 *
 * @level place
 * @need a world whose ground is a square, a campus, a park or streets, with levels, steps and pools
 * @module
 */
import * as THREE from 'three';
import { basinArea } from '../../geometry/ground/basin.js';
import { workedHeights } from '../../geometry/ground/ground-heights.js';
import { layGround } from '../../geometry/ground/laid-ground.js';
import { createBreather } from '../../runtime/loading/lazy-sets.js';
import { cityUniforms, createCityMaterial } from '../towns/city-material.js';
import { cityMesh } from '../towns/city-mesh.js';
import { createBasinWater } from '../water/basin-water.js';

const BOUND = 0.445; // of the side: how far from the middle one gets

/**
 * @param {object} o
 * @param {THREE.Object3D} o.parent What the meshes join.
 * @param {number} [o.size=384] The side of the land, metres, round the origin; brought to whole squares.
 * @param {(x: number, z: number) => number} [o.heightAt] The bare land, metres; a plain unless given.
 * @param {object[]} [o.grades=[]] Where it is worked level or to a slope, as `workedHeights` takes them.
 * @param {object[]} [o.areas=[]] @param {object} [o.base] @param {object[]} [o.flights=[]] @param {object[]} [o.holes=[]] @param {number} [o.cell=2] As `layGround` takes them.
 * @param {object[]} [o.basins=[]] Pools, as `basinArea` takes them; they lie over all areas.
 * @param {number} [o.bound] How far from the middle the visitor gets, metres; not quite to the edge if not given.
 * @param {object[]} [o.roads=[]] The world's roads, for its map; they are drawn only where an area is laid for them.
 * @param {number | null} [o.seaLevel=null] The height of water round it that is another's to draw.
 * @param {ReturnType<typeof cityUniforms>} [o.uniforms] The light its stuffs share with the houses': night, wet. @param {THREE.Material} [o.material] What the ground is drawn with.
 * @param {object} [o.water] Changes to the pools' water (`createBasinWater`).
 * @param {() => Promise<void>} [o.breathe] Waited for between two tiles of the ground, so that the page goes on.
 * @returns {Promise<{ mesh: THREE.Group, groundAt: Function, surfaceAt: Function, areaAt: Function, solids: object[], strikes: object[], seaLevel: number | null,
 *   size: number, bound: number, roads: object[], uniforms: object, water: object, update: (elapsed: number, air?: object) => void, dispose: () => void }>} What `createWorldLand` gives, and
 *   `solids`, the steps' rails for `spaces.addSolids`; `strikes`, where the fountains fall, for their sound.
 */
export async function createLaidLand({
  parent,
  size = 384,
  heightAt = () => 0,
  grades = [],
  areas = [],
  base,
  flights = [],
  holes = [],
  cell = 2,
  basins = [],
  bound,
  roads = [],
  seaLevel = null,
  uniforms = cityUniforms(),
  material = createCityMaterial(uniforms),
  water: look = {},
  breathe = createBreather(),
}) {
  const half = Math.ceil(size / 2 / cell) * cell,
    pools = basins.map(basinArea),
    ground = layGround({
      ...{ base, flights, holes, cell },
      heightAt: grades.length ? workedHeights({ heightAt, grades }) : heightAt,
      rect: { x0: -half, z0: -half, x1: half, z1: half },
      areas: [...areas, ...pools.map(({ area }) => area)],
    }),
    mesh = new THREE.Group();
  for (const { faces } of ground.tiles()) {
    const tile = cityMesh(faces, material);
    tile.matrixAutoUpdate = false;
    mesh.add(tile);
    await breathe();
  }
  const clock = { value: 0 },
    water = createBasinWater({ ...look, parent: mesh, basins: pools, time: clock });
  parent.add(mesh);
  return {
    ...{ mesh, water, uniforms, roads, seaLevel },
    ...{ groundAt: ground.heightAt, surfaceAt: ground.surfaceAt, areaAt: ground.areaAt, solids: ground.solids, strikes: water.strikes },
    ...{ size: half * 2, bound: bound ?? Math.round(half * 2 * BOUND) },
    // the hour and the weather, where the world has a sky
    update(elapsed, air) {
      clock.value = elapsed;
      if (!air) return;
      uniforms.uNight.value = 1 - Math.min(1, Math.max(0, air.day));
      uniforms.uWet.value = air.wet ?? 0;
    },
    dispose() {
      water.dispose();
      for (const tile of mesh.children) tile.geometry?.dispose();
      mesh.removeFromParent();
    },
  };
}
