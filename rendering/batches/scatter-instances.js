/**
 * Instanced foliage and scenery scattering: binds worker-safe placements from `planScatterInstances` into
 * `THREE.InstancedMesh` pools for arbitrary geometries, plant-kit trees, and grass tussocks.
 *
 * ```js
 * const wood = scatterTrees({ parent: scene, seed: 7, attempts: 200, groundAt: () => 0, sample: () => [Math.random() * 80, Math.random() * 80] });
 * wood.total; // how many found a place
 * ```
 *
 * @level place
 * @need a wood
 * @module
 */

import * as THREE from 'three';
import { createNoise } from '../../math/numbers/noise.js';
import { createHash, mulberry32 } from '../../math/numbers/random.js';
import { partsGeometry } from '../../geometry/plants/foliage.js';
import { TRS as defaultTransform } from '../../geometry/builder/primitives.js';
import { createPlantTints } from '../../geometry/plants/plant-tints.js';
import { createTrees } from '../../geometry/plants/plant-trees.js';
import { broadened } from '../../geometry/plants/plant-parts.js';
import { PLAIN_GRASS, tussockGeometry } from '../../geometry/plants/plant-tussock.js';
import { TREE_GROVE, planScatterInstances, planTreeGrove } from '../../geometry/land/scatter-instances.js';
import { leafCardCutout } from '../materials/leaf-card-texture.js';
import { KEPT_BEYOND } from '../../math/numbers/kept-in-reach.js';

const DEFAULT_ROUGHNESS = 0.88;
const DEFAULT_TREE_SPECIES = Object.freeze(['broadleaf', 'conifer', 'cedar']);

function createDefaultFoliageMaterial(roughness) {
  return leafCardCutout(new THREE.MeshStandardMaterial({ vertexColors: true, roughness, side: THREE.DoubleSide }));
}

/**
 * Draws what a worker has planned (`planScatterInstances`), all of it in one call: shingle by the ten thousand, tussocks, shells.
 *
 * @param {{ count: number, matrices: ArrayLike<number>, colours?: ArrayLike<number> | null }} plan - Sixteen numbers and, if they have colours of their
 *   own, three to each.
 * @param {THREE.BufferGeometry} geometry - The one shape they share.
 * @param {THREE.Material} material - What they are drawn with.
 * @returns {THREE.InstancedMesh} The mesh, in no scene yet. It takes shade and casts none.
 */
export function drawPlanned({ count, matrices, colours = null }, geometry, material) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.array.set(matrices);
  if (colours) mesh.instanceColor = new THREE.InstancedBufferAttribute(Float32Array.from(colours), 3);
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.computeBoundingSphere();
  return mesh;
}

/**
 * Scatters one or more geometries as `THREE.InstancedMesh` pools using `planScatterInstances`.
 *
 * @param {object} options - Geometry, placement, material and scene-graph options.
 * @param {THREE.BufferGeometry[]} options.geometries - Variant geometries, one instanced mesh per entry.
 * @param {THREE.Object3D | null} [options.parent=null] - Optional scene or group to attach the created meshes to.
 * @param {THREE.Material | null} [options.material=null] - Shared material (defaults to double-sided vertex-coloured `MeshStandardMaterial`).
 * @param {number} [options.roughness=0.88] - Roughness for the default material when `material` is omitted.
 * @param {number} [options.attempts=90] - Candidate samples passed to `planScatterInstances`.
 * @param {number} [options.maxPerBucket=32] - Maximum instances per geometry variant.
 * @param {(attempt: number) => [number, number] | null | undefined} [options.sample] - Candidate `[x, z]` sampler in metres.
 * @param {(x: number, z: number) => number} [options.groundAt] - Terrain elevation sampler `(x, z) => y` in metres.
 * @param {() => number} [options.random] - Deterministic PRNG in `[0, 1)`.
 * @param {[number, number]} [options.scaleRange=[1, 0]] - Uniform scale `[minScale, scaleSpan]`.
 * @param {number} [options.sink=0] - Vertical sink below `groundAt(x, z)` in metres.
 * @param {boolean} [options.castShadow=true] - Whether each instanced mesh casts shadows.
 * @param {boolean} [options.receiveShadow=true] - Whether each instanced mesh receives shadows.
 * @param {boolean} [options.stopWhenFull=false] - Stop sampling early once every variant bucket is full.
 * @param {((color: THREE.Color, x: number, y: number, z: number, index: number, bucket: number) => void) | null} [options.colorAt=null]
 *   - Writes each placed instance's colour into `color` (from where it stands, its index in its variant and the variant),
 *   multiplied into the material's colour; without it the instances carry no colour of their own.
 * @returns {{ meshes: THREE.InstancedMesh[], material: THREE.Material, total: number, dispose: () => void }}
 */
export function scatterInstances({
  geometries,
  parent = null,
  material = null,
  roughness = DEFAULT_ROUGHNESS,
  attempts = 90,
  maxPerBucket = 32,
  sample,
  groundAt = () => 0,
  random = mulberry32(1),
  scaleRange = [1, 0],
  sink = 0,
  castShadow = true,
  receiveShadow = true,
  stopWhenFull = false,
  colorAt = null,
} = {}) {
  if (!Array.isArray(geometries) || geometries.length === 0) {
    throw new RangeError('geometries must be a non-empty array of BufferGeometry');
  }

  const ownsMaterial = !material;
  const mat = material ?? createDefaultFoliageMaterial(roughness);
  const plan = planScatterInstances({
    attempts,
    maxPerBucket,
    buckets: geometries.length,
    sample,
    groundAt,
    random,
    scaleRange,
    sink,
    stopWhenFull,
  });

  const color = new THREE.Color();
  const meshes = geometries.map((geometry, index) => {
    const { count, matrices } = plan.buckets[index];
    const mesh = new THREE.InstancedMesh(geometry, mat, 0);
    mesh.instanceMatrix = new THREE.InstancedBufferAttribute(matrices, 16);
    mesh.count = count;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    if (colorAt && count > 0) {
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array((matrices.length / 16) * 3), 3);
      for (let i = 0; i < count; i++) {
        colorAt(color, matrices[i * 16 + 12], matrices[i * 16 + 13], matrices[i * 16 + 14], i, index);
        mesh.setColorAt(i, color);
      }
    }
    if (count > 0) {
      mesh.computeBoundingSphere();
      if (mesh.geometry.boundingBox || mesh.geometry.attributes?.position?.array) mesh.computeBoundingBox();
    }
    if (parent) parent.add(mesh);
    return mesh;
  });

  return {
    meshes,
    material: mat,
    total: plan.total,
    dispose() {
      for (const mesh of meshes) mesh.removeFromParent();
      if (ownsMaterial) mat.dispose();
    },
  };
}

/**
 * Builds instanced trees from the engine plant kit (`createTrees`) over a caller-supplied placement sampler.
 *
 * @param {object} [options] - Plant kit, placement and rendering options.
 * @param {THREE.Object3D | null} [options.parent=null] - Optional scene or group receiving the tree meshes.
 * @param {number} [options.seed=0] - World seed for tree builders and default noise/hash/PRNG.
 * @param {{ fbm: Function, vnoise: Function }} [options.noise] - Seeded noise (`createNoise(seed)` by default).
 * @param {Function} [options.hash] - Seeded integer hash (`createHash(seed)` by default).
 * @param {() => number} [options.random] - Deterministic PRNG in `[0, 1)` (`mulberry32(seed)` by default).
 * @param {(x: number, z: number) => number} [options.groundAt] - Terrain elevation sampler `(x, z) => y` in metres.
 * @param {number} [options.attempts=90] - Candidate samples to draw.
 * @param {number} [options.maxPerSpecies=32] - Maximum placed instances per species.
 * @param {Array<'broadleaf' | 'conifer' | 'cedar' | 'burntTree' | 'thornTree' | 'acacia'>} [options.species=['broadleaf', 'conifer', 'cedar']] - Tree species to instance.
 * @param {(attempt: number) => [number, number] | null | undefined} [options.sample] - Candidate `[x, z]` sampler in metres.
 * @param {[number, number]} [options.scaleRange=[0.85, 0.7]] - Uniform scale `[minScale, scaleSpan]`.
 * @param {number} [options.sink=0.12] - Vertical sink below `groundAt(x, z)` in metres.
 * @param {number} [options.roughness=0.88] - Roughness for the default foliage material when `material` is omitted.
 * @param {THREE.Material | null} [options.material=null] - Optional shared foliage material.
 * @param {boolean} [options.castShadow=true] - Whether tree meshes cast shadows.
 * @param {boolean} [options.receiveShadow=true] - Whether tree meshes receive shadows.
 * @returns {{ meshes: THREE.InstancedMesh[], material: THREE.Material, total: number, dispose: () => void }}
 */
export function scatterTrees({
  parent = null,
  seed = 0,
  noise = createNoise(seed),
  hash = createHash(seed),
  random = mulberry32(seed),
  groundAt = () => 0,
  attempts = 90,
  maxPerSpecies = 32,
  species = DEFAULT_TREE_SPECIES,
  sample,
  scaleRange = [0.85, 0.7],
  sink = 0.12,
  roughness = DEFAULT_ROUGHNESS,
  material = null,
  castShadow = true,
  receiveShadow = true,
} = {}) {
  const tints = createPlantTints({ vnoise: noise.vnoise, hash });
  const treeKit = createTrees({ hash, ...tints, seed });
  const builders = {
    broadleaf: () => treeKit.broadleaf(),
    conifer: () => treeKit.conifer(),
    cedar: () => treeKit.cedar(0),
    burntTree: () => treeKit.burntTree(),
    thornTree: () => treeKit.thornTree(),
    acacia: () => treeKit.acacia(),
  };

  const geometries = species.map(name => {
    const build = builders[name];
    if (!build) throw new RangeError(`Unknown tree species "${name}". Expected one of: ${Object.keys(builders).join(', ')}`);
    return partsGeometry(build().near);
  });

  const scattered = scatterInstances({
    parent,
    geometries,
    material,
    roughness,
    attempts,
    maxPerBucket: maxPerSpecies,
    sample,
    groundAt,
    random,
    scaleRange,
    sink,
    castShadow,
    receiveShadow,
    stopWhenFull: false,
  });

  return {
    meshes: scattered.meshes,
    material: scattered.material,
    total: scattered.total,
    dispose() {
      scattered.dispose();
      for (const geometry of geometries) geometry.dispose();
    },
  };
}

/**
 * Scatters instanced grass tussocks (`tussockGeometry`) across terrain points returned by `sample(attempt)`.
 *
 * @param {object} [options] - Tussock, placement and rendering options.
 * @param {THREE.Object3D | null} [options.parent=null] - Optional scene or group receiving the tussock mesh.
 * @param {number} [options.seed=0] - Seed for the tussock geometry (`mulberry32(seed)`).
 * @param {() => number} [options.random] - Deterministic PRNG in `[0, 1)` for placement yaw and scale (`mulberry32(seed)` by default).
 * @param {(x: number, z: number) => number} [options.groundAt] - Terrain elevation sampler `(x, z) => y` in metres.
 * @param {number} [options.count=60] - Maximum number of tussocks to place.
 * @param {number} [options.attempts=110] - Candidate samples to draw before stopping.
 * @param {(attempt: number) => [number, number] | null | undefined} [options.sample] - Candidate `[x, z]` sampler in metres.
 * @param {[number, number]} [options.scaleRange=[0.8, 0.55]] - Uniform scale `[minScale, scaleSpan]`.
 * @param {object} [options.grass=PLAIN_GRASS] - Grass form descriptor passed to `tussockGeometry`.
 * @param {number} [options.roughness=0.88] - Roughness for the default material when `material` is omitted.
 * @param {THREE.Material | null} [options.material=null] - Optional shared foliage material.
 * @param {boolean} [options.castShadow=false] - Whether the tussock mesh casts shadows.
 * @param {boolean} [options.receiveShadow=false] - Whether the tussock mesh receives shadows.
 * @returns {{ mesh: THREE.InstancedMesh, material: THREE.Material, count: number, dispose: () => void }}
 */
export function scatterTussocks({
  parent = null,
  seed = 0,
  random = mulberry32(seed),
  groundAt = () => 0,
  count = 60,
  attempts = 110,
  sample,
  scaleRange = [0.8, 0.55],
  grass = PLAIN_GRASS,
  roughness = DEFAULT_ROUGHNESS,
  material = null,
  castShadow = false,
  receiveShadow = false,
} = {}) {
  const geometry = broadened(tussockGeometry(mulberry32(seed), false, grass), { coloured: true }); // for any material that reads vertex colours
  const scattered = scatterInstances({
    parent,
    geometries: [geometry],
    material,
    roughness,
    attempts,
    maxPerBucket: count,
    sample,
    groundAt,
    random,
    scaleRange,
    sink: 0,
    castShadow,
    receiveShadow,
    stopWhenFull: true,
  });

  return {
    mesh: scattered.meshes[0],
    material: scattered.material,
    count: scattered.total,
    dispose() {
      scattered.dispose();
      geometry.dispose();
    },
  };
}

/**
 * Build a tiled two-LOD grove of trees (such as upland cedars) using {@link geometry/land/scatter-instances!planTreeGrove | planTreeGrove}. Each
 * `squareSize`-metre grid tile selects one `{ near, far }` model variant so neighbouring stands
 * differ, wraps its instanced near and far meshes in a `THREE.LOD` positioned at the tile centroid,
 * and appends trunk circle colliders to `solid` when provided.
 *
 * @param {object} [options]
 * @param {THREE.Object3D | null} [options.parent=null] - Scene or group receiving the tiled `THREE.LOD` stands.
 * @param {Array<{ near: THREE.BufferGeometry, far: THREE.BufferGeometry }> | null} [options.models=null] - Prebuilt variant geometries; defaults to `variants` cedars from `createTrees`.
 * @param {THREE.Material | null} [options.material=null] - Shared foliage material (defaults to double-sided vertex-coloured `MeshStandardMaterial`).
 * @param {number} [options.roughness=0.88] - Roughness for the default foliage material.
 * @param {number} [options.seed=0] - World seed for default cedar variants when `models` is omitted.
 * @param {{ fbm: Function, vnoise: Function }} [options.noise] - Seeded noise for default cedar variants.
 * @param {Function} [options.hash] - Seeded integer hash for default cedar variants.
 * @param {number} [options.variants=TREE_GROVE.variants] - Number of default cedar variants to build when `models` is omitted.
 * @param {{ x: number, z: number }} [options.origin={ x: 0, z: 0 }] - Local frame world origin in metres.
 * @param {(x: number, z: number) => number} [options.ground] - Local ground elevation sampler `(px, pz) => y` in metres.
 * @param {() => number} [options.random] - Deterministic PRNG in `[0, 1)`.
 * @param {number} [options.x=0] - Grove centre local X in metres.
 * @param {number} [options.z=0] - Grove centre local Z in metres.
 * @param {number} [options.rx=40] - Grove half-width along X in metres.
 * @param {number} [options.rz=40] - Grove half-depth along Z in metres.
 * @param {number} [options.count=40] - Candidate tree positions to sample.
 * @param {(px: number, pz: number) => boolean} [options.clear] - Exclusion predicate in local coordinates.
 * @param {Array<{ x: number, z: number, r: number }> | null} [options.solid=null] - Optional array receiving trunk circle colliders.
 * @param {number} [options.squareSize=TREE_GROVE.squareSize] - Tile square edge length in metres.
 * @param {number} [options.nearDistance=TREE_GROVE.nearDistance] - Distance in metres where far geometry replaces near geometry.
 * @param {number} [options.sink=TREE_GROVE.sink] - Vertical sink below `ground(px, pz)` in metres.
 * @param {readonly [number, number]} [options.scaleRange=TREE_GROVE.scaleRange] - Uniform scale `[min, span]`.
 * @param {number} [options.leanSpan=TREE_GROVE.leanSpan] - Trunk lean span in radians.
 * @param {readonly [number, number]} [options.shadeRange=TREE_GROVE.shadeRange] - Greyscale shade `[min, span]`.
 * @param {number} [options.colliderRadius=TREE_GROVE.colliderRadius] - Trunk collider radius per unit scale in metres.
 * @param {boolean} [options.castShadow=true] - Whether instanced stands cast shadows.
 * @param {boolean} [options.receiveShadow=true] - Whether instanced stands receive shadows.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @returns {{ lods: THREE.LOD[], material: THREE.Material, solids: Array<{ x: number, z: number, r: number }>, total: number, dispose: () => void }}
 */
export function scatterTreeGrove({
  parent = null,
  models = null,
  material = null,
  roughness = DEFAULT_ROUGHNESS,
  seed = 0,
  noise = null,
  hash = null,
  variants = TREE_GROVE.variants,
  origin = { x: 0, z: 0 },
  ground = () => 0,
  random = mulberry32(seed || 1),
  x = 0,
  z = 0,
  rx = 40,
  rz = 40,
  count = 40,
  clear = () => false,
  solid = null,
  squareSize = TREE_GROVE.squareSize,
  nearDistance = TREE_GROVE.nearDistance,
  sink = TREE_GROVE.sink,
  scaleRange = TREE_GROVE.scaleRange,
  leanSpan = TREE_GROVE.leanSpan,
  shadeRange = TREE_GROVE.shadeRange,
  colliderRadius = TREE_GROVE.colliderRadius,
  castShadow = true,
  receiveShadow = true,
  transform = defaultTransform,
} = {}) {
  const ownsMaterial = !material;
  const leaves = material ?? createDefaultFoliageMaterial(roughness);
  const ownsModels = !models;
  const resolvedModels =
    models ??
    (() => {
      const n = noise ?? createNoise(seed);
      const h = hash ?? createHash(seed);
      const tints = createPlantTints({ vnoise: n.vnoise, hash: h });
      const treeKit = createTrees({ hash: h, ...tints, seed });
      return Array.from({ length: variants }, (_, i) => {
        const shape = treeKit.cedar(i);
        return { near: partsGeometry(shape.near), far: partsGeometry(shape.far) };
      });
    })();

  const plan = planTreeGrove({
    origin,
    ground,
    random,
    x,
    z,
    rx,
    rz,
    count,
    clear,
    squareSize,
    sink,
    scaleRange,
    leanSpan,
    shadeRange,
    colliderRadius,
  });
  if (solid) for (let i = 0; i < plan.solids.length; i++) solid.push(plan.solids[i]);

  const tone = new THREE.Color();
  const lods = [];
  for (const { key, mid, trees } of plan.squares) {
    const model = resolvedModels[Math.abs(key) % resolvedModels.length];
    const wood = new THREE.LOD();
    const near = new THREE.InstancedMesh(model.near, leaves, trees.length);
    const far = new THREE.InstancedMesh(model.far, leaves, trees.length);
    for (let i = 0; i < trees.length; i++) {
      const [tx, ty, tz, size, turn, lean, shade] = trees[i];
      const matrix = transform(tx - mid[0], ty - mid[1], tz - mid[2], size, size, size, turn, lean, lean * 0.6);
      tone.setScalar(shade);
      near.setMatrixAt(i, matrix);
      near.setColorAt(i, tone);
      far.setMatrixAt(i, matrix);
      far.setColorAt(i, tone);
    }
    near.castShadow = castShadow;
    near.receiveShadow = receiveShadow;
    far.castShadow = castShadow;
    far.receiveShadow = receiveShadow;
    near.computeBoundingSphere();
    far.computeBoundingSphere();
    if (near.geometry.boundingBox || near.geometry.attributes?.position?.array) near.computeBoundingBox();
    if (far.geometry.boundingBox || far.geometry.attributes?.position?.array) far.computeBoundingBox();
    wood.position.set(mid[0], mid[1], mid[2]);
    wood.addLevel(near, 0);
    wood.addLevel(far, nearDistance, KEPT_BEYOND);
    if (parent) parent.add(wood);
    lods.push(wood);
  }

  return {
    lods,
    material: leaves,
    solids: plan.solids,
    total: plan.total,
    dispose() {
      for (const wood of lods) wood.removeFromParent();
      if (ownsMaterial) leaves.dispose();
      if (ownsModels) {
        for (const model of resolvedModels) {
          model.near.dispose();
          model.far.dispose();
        }
      }
    },
  };
}
