/**
 * Planted shrubs and tufts drawn as one: a stand of hundreds, or a whole land's, is one draw (`plant-batch.js`), each plant near or
 * far by the eye's own distance from it, and none that is out of sight.
 *
 * ```js
 * const bush = { near: shrubGeometry(SHRUBS.sage), far: shrubGeometry(SHRUBS.sage, { far: true }) };
 * const matrices = new Float32Array(20 * 16);
 * for (let i = 0; i < 20; i++) new THREE.Matrix4().setPosition(i * 3, 0, 0).toArray(matrices, i * 16);
 * const stand = standPlants([{ matrices, colours: new Float32Array(60).fill(1), models: [bush] }], { material: createSmallPlants().shrubBatchMaterial, group: scene });
 * stand.choose(camera); // each frame
 * ```
 *
 * @level part
 * @need hundreds of bushes in one draw, each detailed only near the eye
 * @module
 */
import { instancedMesh, partitionInstances, splitInstanceVariants } from '../../geometry/builder/instances.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { createPlantBatch, mergePlantModels } from './plant-batch.js';

/**
 * Defaults of {@link standPlants}, metres: the side of the squares they are culled by, the distance within which a plant is drawn
 * near, and that beyond which it is drawn distant.
 */
export const PLANT_STAND = Object.freeze({ metres: 20, nearTo: 24, distantFrom: 110 });

const MOST = 64, // plants to a slot of the batch, at most: a square of more takes several
  merged = new WeakMap(); // the models of a list of pairs in one geometry, by its first near one
function mergedOf(models) {
  const [{ near }] = models,
    held = merged.get(near);
  if (held?.models.length === models.length && held.models.every((pair, i) => pair.near === models[i].near)) return held.all;
  const all = mergePlantModels(['near', 'far', 'distant'].flatMap(which => models.map(pair => pair[which] ?? null)));
  merged.set(near, { models: [...models], all });
  all.geometry.addEventListener('dispose', () => merged.delete(near)); // the page has none of its numbers left: they are merged again
  return all;
}

const _plant = { x: 0, y: 0, z: 0, turn: 0, wide: 0, tall: 0, r: 0, g: 0, b: 0, dry: 0, stalks: 0, broad: 0 };
// The plant of instance `one`, from its matrix and colour.
function plantOf({ matrices, colours }, one, leans) {
  const at = one * 16,
    tall = Math.hypot(matrices[at + 4], matrices[at + 5], matrices[at + 6]);
  _plant.x = matrices[at + 12];
  _plant.y = matrices[at + 13];
  _plant.z = matrices[at + 14];
  _plant.turn = Math.atan2(-matrices[at + 2], matrices[at]);
  _plant.wide = Math.hypot(matrices[at], matrices[at + 1], matrices[at + 2]);
  _plant.tall = tall;
  _plant.r = colours[one * 3];
  _plant.g = colours[one * 3 + 1];
  _plant.b = colours[one * 3 + 2];
  _plant.stalks = leans ? matrices[at + 4] / tall : 0;
  _plant.broad = leans ? matrices[at + 6] / tall : 0;
  return _plant;
}

/**
 * Stands copies of a few models in `group`, every plant keeping the model chosen from where it stands.
 * @param {{ matrices: Float32Array, colours: Float32Array, models: { near: THREE.BufferGeometry, far: THREE.BufferGeometry, distant?: THREE.BufferGeometry }[] }[]} beds -
 *   The plants, as `instanceArrays` holds them, each scaled alike along both its breadths, and what those of a bed are drawn as.
 * @param {object} options
 * @param {(uniforms: object) => THREE.Material} options.material - The stand's own material: `createSmallPlants`'s `shrubBatchMaterial`,
 *   or its `batchMaterial` for tufts, which stand upright.
 * @param {THREE.Object3D} options.group - Where the stand is added.
 * @param {number} [options.metres] - Infinity where each bed is a square already.
 * @param {number} [options.nearTo]
 * @param {boolean} [options.leans=true] - Whether the plants lean as they are put, which takes a material that reads it.
 * @param {((uniforms: object) => THREE.Material) | null} [options.casts=null] - What the near plants cast shadows with, if they do:
 *   `createSmallPlants`'s `castMaterial`.
 * @param {number} [options.layer=0]
 * @param {number} [options.seenTo=Infinity] - Metres from the eye beyond which its plants are not drawn; toward it they grow small.
 * @param {((copies: THREE.InstancedMesh) => void) | null} [options.sight=null] - Told of all the copies of a model in a square, as a mesh
 *   that is never drawn: for a camera's line of sight (`createInstanceSight`).
 * @returns {ReturnType<typeof createPlantBatch> | null} The batch, or null where there is no plant. As a cell's `stand` it takes its
 *   distances from a level of detail (`createCellLod`).
 */
export const standPlants = (beds, options) => atOnce(standingPlants(beds, options));

/**
 * The same stand made in steps, for a page that draws meanwhile (`overFrames`, runtime/frames/in-steps.js): it is in `group` only when it is whole.
 * @param {Parameters<typeof standPlants>[0]} beds @param {Parameters<typeof standPlants>[1]} options As {@link standPlants} takes them.
 * @returns {Generator<void, ReturnType<typeof createPlantBatch> | null>}
 */
export function* standingPlants(
  beds,
  {
    material,
    group,
    metres = PLANT_STAND.metres,
    nearTo = PLANT_STAND.nearTo,
    leans = true,
    casts = null,
    layer = 0,
    sight = null,
    seenTo = Infinity,
  },
) {
  const pairs = [...new Set(beds.flatMap(bed => bed.models))],
    squares = [];
  let slots = 0,
    most = 0;
  for (const { models, ...copies } of beds) {
    if (!copies.matrices.length) continue;
    for (const square of metres < Infinity ? partitionInstances(copies, metres) : [copies]) {
      const count = square.matrices.length / 16;
      squares.push({ models, buckets: splitInstanceVariants(square, models.length) });
      slots += Math.ceil(count / MOST);
      most = Math.max(most, Math.min(MOST, count));
    }
  }
  if (!slots) return null;
  yield;
  const models = mergedOf(pairs);
  yield;
  const batch = createPlantBatch({
    models,
    farAs: [
      ...pairs.map((_, i) => pairs.length + i),
      ...pairs.map(({ distant }, i) => (distant ? 2 * pairs.length + i : -1)),
      ...pairs.map(() => -1),
    ],
    levels: [{ slots, most }],
    material,
    depthMaterial: casts,
  });
  batch.turn(nearTo, PLANT_STAND.distantFrom);
  if (seenTo < Infinity) batch.span(0, 0, seenTo);
  for (const { models, buckets } of squares) {
    let noted = 0;
    for (const { variant, ...copies } of buckets) {
      const kind = pairs.indexOf(models[variant]);
      for (let one = 0; one < copies.matrices.length / 16; one++) {
        batch.note(kind, plantOf(copies, one, leans));
        if (++noted < most) continue;
        batch.lay(batch.take(0));
        noted = 0;
      }
      sight?.(instancedMesh(models[variant].near, batch.mesh.material, copies));
    }
    if (noted) batch.lay(batch.take(0));
    yield;
  }
  batch.mesh.name = 'a stand of plants';
  batch.mesh.layers.set(layer);
  group.add(batch.mesh);
  return batch;
}
