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
import { createSimpleWater } from '../water/water-simple.js';

const BOUND = 0.445; // of the side: how far from the middle one gets

// The coarser country round a land; its own squares end where the land's begin.
function roundOf({ size, cell = 16, base, areas = [] }, heightAt, inner) {
  const half = Math.ceil(size / 2 / cell) * cell,
    rect = { x0: -half, z0: -half, x1: half, z1: half };
  for (const side of Object.values(inner))
    if (side % cell) throw new RangeError(`The land's side at ${side} m does not lie on the lines of the ${cell} m squares round it`);
  return { rect, ground: layGround({ heightAt, rect, areas, base, cell, within: inner, tile: cell * 32 }) };
}

/**
 * @param {object} o
 * @param {THREE.Object3D} o.parent What the meshes join.
 * @param {number} [o.size=384] The side of the land, metres, round the origin; brought to whole squares.
 * @param {{ x0: number, z0: number, x1: number, z1: number }} [o.rect] Where the land lies, metres, in the place of `size`, if it is no square round the origin: a valley, a
 *   shore, a hill down to its harbour.
 * @param {(x: number, z: number) => number} [o.heightAt] The bare land, metres; a plain unless given.
 * @param {object[]} [o.grades=[]] Where it is worked level or to a slope, as `workedHeights` takes them.
 * @param {object[]} [o.areas=[]] @param {object} [o.base] @param {object[]} [o.flights=[]] @param {object[]} [o.holes=[]] @param {number} [o.cell=2] As `layGround` takes them.
 * @param {object[]} [o.basins=[]] Pools, as `basinArea` takes them; they lie over all areas.
 * @param {number} [o.bound] How far from the middle the visitor gets, metres; not quite to the edge of the finer land if not given.
 * @param {object[]} [o.roads=[]] The world's roads, for its map; they are drawn only where an area is laid for them.
 * @param {{ size: number, cell?: number, base?: object, areas?: object[], hem?: number }} [o.round] The country round it, laid in the same way but coarser: `size` metres
 *   across, in squares of `cell` (16); `areas` its own, `hem` how far its finer middle hangs down at the seam (2).
 * @param {number | null} [o.seaLevel=null] The height of a sea, metres. @param {object | null} [o.sea] Draws it (`createSimpleWater`), over all the land there is; if
 *   not given, the water at `seaLevel` is another's to draw.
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
  rect: told,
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
  round = null,
  seaLevel = null,
  sea = null,
  uniforms = cityUniforms(),
  material = createCityMaterial(uniforms),
  water: look = {},
  breathe = createBreather(),
}) {
  const half = Math.ceil(size / 2 / cell) * cell,
    pools = basins.map(basinArea),
    worked = grades.length ? workedHeights({ heightAt, grades }) : heightAt,
    rect = told ?? { x0: -half, z0: -half, x1: half, z1: half },
    reach = Math.max(...Object.values(rect).map(Math.abs)), // of the finer land, from the origin
    ground = layGround({
      ...{ base, flights, holes, cell, rect },
      heightAt: worked,
      areas: [...areas, ...pools.map(({ area }) => area)],
      skirt: round ? (round.hem ?? 2) : 0,
    }),
    mesh = new THREE.Group();
  async function lay({ tiles }) {
    for (const { faces } of tiles()) {
      const tile = cityMesh(faces, material);
      tile.matrixAutoUpdate = false;
      mesh.add(tile);
      await breathe();
    }
  }
  await lay(ground);
  const coarse = round && roundOf({ base, ...round }, worked, rect),
    whole = coarse?.rect.x1 ?? reach;
  if (coarse) await lay(coarse.ground);
  const waves =
    sea && seaLevel !== null
      ? createSimpleWater({
          ...{ width: whole * 2, depth: whole * 2, segs: 300, middle: Math.min(whole * 2, reach * 4), level: seaLevel },
          depthAt: (x, z) => Math.max(0, seaLevel - worked(x, z)),
          ...sea,
        })
      : null;
  if (waves) mesh.add(waves.mesh);
  const clock = { value: 0 },
    from = name =>
      coarse ? (x, z) => (x >= rect.x0 && x <= rect.x1 && z >= rect.z0 && z <= rect.z1 ? ground : coarse.ground)[name](x, z) : ground[name],
    water = createBasinWater({ ...look, parent: mesh, basins: pools, time: clock });
  parent.add(mesh);
  return {
    ...{ mesh, water, uniforms, roads, seaLevel },
    ...{ groundAt: from('heightAt'), surfaceAt: from('surfaceAt'), areaAt: from('areaAt'), solids: ground.solids, strikes: water.strikes },
    ...{ size: whole * 2, bound: bound ?? Math.round(reach * 2 * BOUND) },
    // the hour and the weather, where the world has a sky
    update(elapsed, air) {
      clock.value = elapsed;
      waves?.update(elapsed);
      if (!air) return;
      uniforms.uNight.value = 1 - Math.min(1, Math.max(0, air.day));
      uniforms.uWet.value = air.wet ?? 0;
    },
    dispose() {
      water.dispose();
      waves?.dispose();
      for (const tile of mesh.children) tile.geometry?.dispose();
      mesh.removeFromParent();
    },
  };
}
