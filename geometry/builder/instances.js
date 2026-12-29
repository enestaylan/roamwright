/**
 * Copies of one model: the arrays that say where each stands and its tint, filled on a worker of the pool or on the page
 * (instanceArrays, putInstance), and the instanced meshes the page draws from them (instancedMesh, instancedTwin).
 *
 * ```js
 * const stones = placeInstances({
 *   geometry,
 *   material,
 *   capacity: 1000,
 *   place: put => {
 *     for (let i = 0; i < 1000; i++) put(new THREE.Matrix4().makeTranslation(i % 40, 0, Math.floor(i / 40)), 0x9a948a);
 *   },
 * });
 * scene.add(stones);
 * ```
 *
 * @level matter
 * @need a thousand copies of one model in a single draw
 * @module
 */

import * as THREE from 'three';
import { createHash } from '../../math/numbers/random.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { geometryView } from '../meshes/geometry-view.js';
import { whiteInstanceColor } from './instance-color.js';
import { markStill } from '../meshes/still-mark.js';
import { stoneFamily, stoneIndexAt } from '../stones/stone-family.js';

/**
 * Allocate space for one matrix and one linear RGB colour per instance.
 *
 * @param {number} instanceCount How many.
 * @returns {{ matrices: Float32Array, colours: Float32Array }} The arrays, all nought.
 */
const instanceArrays = instanceCount => ({ matrices: new Float32Array(instanceCount * 16), colours: new Float32Array(instanceCount * 3) });
/**
 * Write the transform and linear RGB colour at instanceIndex in Three.js buffer order.
 *
 * @param {{ matrices: Float32Array, colours: Float32Array }} arrays Written to ({@link instanceArrays}).
 * @param {THREE.Matrix4} matrix Where it stands.
 * @param {number} red Linear; `green` and `blue` likewise.
 * @param {number} green
 * @param {number} blue
 */
function putInstance(arrays, instanceIndex, matrix, red, green, blue) {
  matrix.toArray(arrays.matrices, instanceIndex * 16);
  arrays.colours[instanceIndex * 3] = red;
  arrays.colours[instanceIndex * 3 + 1] = green;
  arrays.colours[instanceIndex * 3 + 2] = blue;
}

const variantHash = createHash();

/**
 * Sort the copies of a kind into a bucket to a model, so that a kind drawn as several models costs one instanced mesh to a
 * model and no copy changes its place, size or tint. A copy's model is chosen from where it stands, rounded to the nearest
 * thirteenth of a metre as a level of detail's handovers are: the choice is the same on a worker and on the page, whatever order
 * the copies come in, and draws nothing from a world's own random streams.
 *
 * @param {{matrices: Float32Array, colours: Float32Array}} arrays - The copies: each one's matrix and linear RGB colour (`instanceArrays`).
 * @param {number} variantCount - How many models the kind has.
 * @param {object} [o]
 * @param {number} [o.salt=0] - Sets one kind's choices apart from another's at the same place.
 * @param {boolean} [o.oneModel=false] - Whether every copy takes one model, that of the first copy's place: for a gathered cell
 *   of few copies, which would otherwise cost a draw call to a model for the sake of two or three trees.
 * @returns {Array<{variant: number, matrices: Float32Array, colours: Float32Array}>} A bucket to each model that has copies,
 *   in the models' order and the copies' own order within it. One model gives `arrays` itself; several make exact-sized
 *   buckets holding as many numbers in all as `arrays` does.
 * @throws {RangeError} If `variantCount` is not a whole number of one or more.
 */
export function splitInstanceVariants({ matrices, colours }, variantCount, { salt = 0, oneModel = false } = {}) {
  if (!Number.isInteger(variantCount) || variantCount < 1) throw new RangeError('variantCount must be a whole number of one or more');
  const count = matrices.length / 16;
  if (!count) return [];
  const modelAt = at =>
    Math.floor(variantHash(Math.round(matrices[at + 12] * 13), Math.round(matrices[at + 14] * 13), salt) * variantCount);
  if (variantCount === 1) return [{ variant: 0, matrices, colours }];
  if (oneModel) return [{ variant: modelAt(0), matrices, colours }];

  const models = new Uint8Array(count),
    sizes = new Uint32Array(variantCount),
    filled = new Uint32Array(variantCount),
    buckets = [],
    byModel = [];
  for (let i = 0; i < count; i++) sizes[(models[i] = modelAt(i * 16))]++;
  for (let variant = 0; variant < variantCount; variant++) {
    if (!sizes[variant]) continue;
    byModel[variant] = { variant, ...instanceArrays(sizes[variant]) };
    buckets.push(byModel[variant]);
  }
  for (let i = 0; i < count; i++) {
    const model = models[i],
      bucket = byModel[model],
      at = filled[model]++;
    bucket.matrices.set(matrices.subarray(i * 16, i * 16 + 16), at * 16);
    bucket.colours.set(colours.subarray(i * 3, i * 3 + 3), at * 3);
  }
  return buckets;
}

/**
 * An instanced mesh of `geometry` drawn at the copies of `arrays`. It is made empty and then given them, so that it does not first
 * write a matrix of its own for every copy only to have it replaced.
 *
 * @param {THREE.BufferGeometry} geometry The shape every copy has.
 * @param {THREE.Material} material What it is drawn with.
 * @param {object} arrays
 * @param {Float32Array} arrays.matrices The copies ({@link instanceArrays}): sixteen numbers of
 *   `matrices` and three of `colours` to each.
 * @param {Float32Array} arrays.colours
 * @returns {THREE.InstancedMesh} The mesh.
 */
function instancedMesh(geometry, material, { matrices, colours }) {
  const mesh = new THREE.InstancedMesh(geometry, material, 0);
  mesh.instanceMatrix = new THREE.InstancedBufferAttribute(matrices, 16);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(colours, 3);
  mesh.count = matrices.length / 16;
  return mesh;
}
/**
 * A second model drawn at the copies of `mesh` (its far version), once the mesh's bounds are worked out: it shares the arrays on the
 * graphics card and the bounds.
 *
 * @param {THREE.BufferGeometry} geometry The second model.
 * @param {THREE.Material} material What it is drawn with.
 * @returns {THREE.InstancedMesh} The mesh.
 */
function instancedTwin(geometry, material, mesh) {
  const twin = new THREE.InstancedMesh(geometry, material, 0);
  twin.instanceMatrix = mesh.instanceMatrix;
  twin.instanceColor = mesh.instanceColor;
  twin.count = mesh.count;
  twin.boundingSphere = mesh.boundingSphere;
  if (mesh.boundingBox) twin.boundingBox = mesh.boundingBox;
  return twin;
}

const FEWEST_APART = 12, // stones: fewer than these are drawn as one shape, a draw call being dearer than the likeness is seen
  COPIES_A_STEP = 4000; // of a family, gone through in one step of the work

/**
 * Has the copies of a stone drawn as the stones of its family, each place keeping the one that lies there: `mesh` keeps those of its
 * own shape, and a mesh for each of the others hangs under it, so that whoever holds, hides or moves `mesh` has them all.
 *
 * @param {THREE.InstancedMesh} mesh The copies, all placed; one of another shape than a stone is left as it is.
 * @returns {THREE.InstancedMesh} `mesh`.
 */
const drawAsFamily = mesh => atOnce(drawAsFamilyWork(mesh));

/**
 * The same in steps (runtime/frames/in-steps.js), for thousands of copies placed while the world is being drawn. Until it ends `mesh` is not
 * to be drawn.
 *
 * @param {THREE.InstancedMesh} mesh As {@link drawAsFamily}'s.
 * @yields {void} Every few thousand copies, and after each of the family.
 * @returns {Generator<void, THREE.InstancedMesh>}
 */
function* drawAsFamilyWork(mesh) {
  const { kin } = stoneFamily(mesh.geometry),
    count = mesh.count;
  if (kin.length < 2 || count < FEWEST_APART) return mesh;
  const matrices = mesh.instanceMatrix.array,
    colours = mesh.instanceColor?.array ?? null,
    kindAt = new Uint8Array(count),
    counts = new Uint32Array(kin.length);
  for (let i = 0; i < count; i++) {
    if (i && i % COPIES_A_STEP === 0) yield;
    counts[(kindAt[i] = stoneIndexAt(kin.length, matrices[i * 16 + 12], matrices[i * 16 + 14], matrices[i * 16 + 13]))]++;
  }
  const buckets = kin.map((_, k) => ({
    matrices: new Float32Array(counts[k] * 16),
    colours: colours && new Float32Array(counts[k] * 3),
    filled: 0,
  }));
  for (let i = 0; i < count; i++) {
    if (i % COPIES_A_STEP === 0) yield;
    const bucket = buckets[kindAt[i]],
      at = bucket.filled++;
    bucket.matrices.set(matrices.subarray(i * 16, i * 16 + 16), at * 16);
    bucket.colours?.set(colours.subarray(i * 3, i * 3 + 3), at * 3);
  }
  for (const [k, bucket] of buckets.entries()) {
    if (!bucket.filled) continue;
    yield;
    const drawn = k === 0 ? mesh : new THREE.InstancedMesh(geometryView(kin[k]), mesh.material, 0);
    if (k === 0 && mesh.geometry !== kin[0]) mesh.geometry = geometryView(kin[0]);
    drawn.instanceMatrix = new THREE.InstancedBufferAttribute(bucket.matrices, 16);
    if (bucket.colours) drawn.instanceColor = new THREE.InstancedBufferAttribute(bucket.colours, 3);
    drawn.count = bucket.filled;
    if (drawn === mesh) continue;
    drawn.castShadow = mesh.castShadow;
    drawn.receiveShadow = mesh.receiveShadow;
    drawn.renderOrder = mesh.renderOrder;
    drawn.layers.mask = mesh.layers.mask;
    drawn.computeBoundingSphere();
    mesh.add(drawn);
  }
  if (!buckets[0].filled) mesh.count = 0;
  return mesh;
}

/**
 * Copies of one unit shape gathered as a builder gathers its parts (add(shape, colour, matrix), as GB's add, at the builder's origin
 * ox, oy, oz), then drawn as one instanced mesh: thousands of small stones that would be one mesh of their own vertices are one
 * shape and a matrix and a colour to each, a fortieth of the bytes to hand to the card, and as many triangles drawn.
 */
class Copies {
  constructor(shape) {
    this.shape = shape;
    this.ox = this.oy = this.oz = 0;
    this.matrices = [];
    this.colours = [];
  }
  /**
   * Gathers copies from a list.
   *
   * @param {THREE.BufferGeometry} shape The shape they all have.
   * @param {{ at: THREE.Matrix4, color: number[] }[]} rows Where each stands and its linear colour.
   * @returns {Copies} They, to be drawn with `mesh`.
   */
  static of(shape, rows) {
    const copies = new Copies(shape);
    for (const { at, color } of rows) copies.add(shape, color, at);
    return copies;
  }
  /**
   * Adds one copy.
   *
   * @param {THREE.BufferGeometry} shape The shape they all have; another throws.
   * @param {number[]} color Linear colour.
   * @param {THREE.Matrix4} transform Where it stands.
   */
  add(shape, color, transform) {
    if (shape !== this.shape) throw new Error('Copies hold one shape');
    const elements = transform.elements;
    this.matrices.push(...elements);
    const at = this.matrices.length - 4; // the translation, moved to the builder's origin
    this.matrices[at] += this.ox;
    this.matrices[at + 1] += this.oy;
    this.matrices[at + 2] += this.oz;
    this.colours.push(color[0], color[1], color[2]);
  }
  /**
   * The instanced mesh of the copies under `parent`, standing still, casting a shadow unless told not to; the lists are let go.
   *
   * @param {THREE.Material} material What it is drawn with.
   * @returns {THREE.InstancedMesh} The mesh.
   */
  mesh(material, parent, shadow = true) {
    const mesh = instancedMesh(geometryView(this.shape), material, {
      matrices: new Float32Array(this.matrices),
      colours: new Float32Array(this.colours),
    });
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    drawAsFamily(mesh);
    mesh.computeBoundingSphere();
    if (mesh.geometry.boundingBox || mesh.geometry.attributes?.position?.array) mesh.computeBoundingBox();
    if (shadow) mesh.traverse(markStill);
    this.matrices = this.colours = null;
    if (parent) parent.add(mesh);
    return mesh;
  }
}

export { Copies, drawAsFamily, drawAsFamilyWork, instanceArrays, instancedMesh, instancedTwin, placeInstances, putInstance };

/**
 * Create a static `THREE.InstancedMesh` populated through a callback `place(put, scratchColor)`
 * that emits each instance with `put(matrix, optionalTint)`. Sets `mesh.count` to the actual
 * number placed, configures shadow flags, computes the bounding sphere, and attaches to `parent`.
 *
 * @param {object} options
 * @param {THREE.BufferGeometry} options.geometry - Instanced geometry.
 * @param {THREE.Material} options.material - Instanced material.
 * @param {number} options.capacity - Maximum number of instances to allocate.
 * @param {(put: (matrix: THREE.Matrix4, tint?: number | THREE.Color | readonly [number, number, number]) => void, color: THREE.Color) => void} options.place
 *   - Callback invoking `put(matrix, tint)` once per placed instance.
 * @param {THREE.Object3D | null} [options.parent=null] - Optional scene or group to attach the mesh to.
 * @param {boolean} [options.castShadow=true] - Whether the instanced mesh casts shadows.
 * @param {boolean} [options.receiveShadow=true] - Whether the instanced mesh receives shadows.
 * @param {boolean} [options.computeBounds=true] - Whether to call `computeBoundingSphere()` after filling.
 * @param {boolean} [options.tinted=false] - Give every copy a colour, white unless `put` tints it, even when none is tinted:
 *   the mesh is then drawn by the one program (and shadow program) its material's tinted instanced meshes are, instead of a
 *   variant of its own without instance colours, one program fewer to build on a first visit where both are drawn.
 * @returns {THREE.InstancedMesh}
 */
function placeInstances({
  geometry,
  material,
  capacity,
  place,
  parent = null,
  castShadow = true,
  receiveShadow = true,
  computeBounds = true,
  tinted = false,
}) {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  if (tinted) whiteInstanceColor(mesh);
  const color = new THREE.Color();
  let count = 0;
  const put = (matrix, tint) => {
    mesh.setMatrixAt(count, matrix);
    if (tint !== undefined && tint !== null) {
      if (typeof tint === 'number') color.setHex(tint);
      else if (Array.isArray(tint)) color.setRGB(tint[0], tint[1], tint[2]);
      else color.copy(tint);
      mesh.setColorAt(count, color);
    }
    count++;
  };
  place(put, color);
  mesh.count = count;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  drawAsFamily(mesh);
  if (computeBounds && mesh.count > 0) {
    mesh.computeBoundingSphere();
    if (mesh.geometry.boundingBox || mesh.geometry.attributes?.position?.array) mesh.computeBoundingBox();
  }
  if (parent) parent.add(mesh);
  return mesh;
}

/**
 * Round-robin instanced batch builder over an array of variant geometries: distributes added
 * `(matrix, [r, g, b])` instances evenly across `shapes`, then emits one static `THREE.InstancedMesh`
 * per non-empty variant into a scene or group.
 *
 * @param {THREE.BufferGeometry[]} shapes - Variant geometries (each copied through `geometryView` on build).
 * @param {number} maxInstances - Maximum total capacity allocated per shape bucket.
 * @returns {{
 *   put: (matrix: THREE.Matrix4, rgb: readonly [number, number, number]) => void,
 *   addTo: (group: THREE.Object3D, material: THREE.Material, options?: { castShadow?: boolean, receiveShadow?: boolean }) => THREE.InstancedMesh[],
 * }}
 */
export function createShapeBatches(shapes, maxInstances) {
  const batches = shapes.map(() => ({ copies: instanceArrays(maxInstances), count: 0 }));
  let turn = 0;
  return {
    put(matrix, [r, g, b]) {
      const batch = batches[turn++ % batches.length];
      putInstance(batch.copies, batch.count++, matrix, r, g, b);
    },
    addTo(group, material, { castShadow = false, receiveShadow = true } = {}) {
      const meshes = [];
      batches.forEach(({ copies, count }, i) => {
        if (!count) return;
        const mesh = instancedMesh(geometryView(shapes[i]), material, {
          matrices: copies.matrices.subarray(0, count * 16),
          colours: copies.colours.subarray(0, count * 3),
        });
        mesh.castShadow = castShadow;
        mesh.receiveShadow = receiveShadow;
        mesh.matrixAutoUpdate = false;
        mesh.computeBoundingSphere();
        if (mesh.geometry.boundingBox || mesh.geometry.attributes?.position?.array) mesh.computeBoundingBox();
        if (group) group.add(mesh);
        meshes.push(mesh);
      });
      return meshes;
    },
  };
}

/**
 * Partition static world-space transforms and their colors into independently cullable cells. A single cell keeps its original arrays;
 * order within every cell is stable.
 *
 * @param {number} cellSize The side of a cell, metres.
 * @returns {object[]} The arrays of each cell.
 */
export function partitionInstances(arrays, cellSize) {
  if (!(cellSize > 0)) throw new RangeError('Expected a positive cell size');
  return [...groupInstances(arrays, (x, z) => Math.floor(x / cellSize) + ',' + Math.floor(z / cellSize)).values()];
}

/**
 * Sort copies into groups by where they stand, no copy changing its place, size or tint, nor its order within its group.
 *
 * @template Key
 * @param {{ matrices: Float32Array, colours: Float32Array }} arrays - The copies (`instanceArrays`).
 * @param {(x: number, z: number) => Key} groupAt - The group of the copy that stands at (x, z), metres.
 * @returns {Map<Key, { matrices: Float32Array, colours: Float32Array }>} The copies of each group, the groups in the order they are
 *   first met. Where all are of one group it holds `arrays` itself.
 */
export function groupInstances(arrays, groupAt) {
  const { matrices, colours } = arrays,
    groups = new Map();
  for (let i = 0; i < matrices.length / 16; i++) {
    const key = groupAt(matrices[i * 16 + 12], matrices[i * 16 + 14]),
      ids = groups.get(key);
    if (ids) ids.push(i);
    else groups.set(key, [i]);
  }
  for (const [key, ids] of groups) {
    if (groups.size === 1) return groups.set(key, arrays);
    const group = instanceArrays(ids.length);
    ids.forEach((id, i) => {
      group.matrices.set(matrices.subarray(id * 16, id * 16 + 16), i * 16);
      group.colours.set(colours.subarray(id * 3, id * 3 + 3), i * 3);
    });
    groups.set(key, group);
  }
  return groups;
}
