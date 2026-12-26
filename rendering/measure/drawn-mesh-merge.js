/**
 * One main-camera snapshot of meshes and piece batches merged by exact material, for the draw-work probe (`perf-probe-draws.js`): the
 * same drawn triangles in fewer main-pass submissions, while the originals keep the shadow passes.
 *
 * @level page
 * @module
 */

import * as THREE from 'three';
import { attributeOver, attributeStore } from '../../geometry/meshes/geometry-view.js';
import { geometryMergeLayout, mergedGroup } from './static-mesh-merge.js';

function arrayType(gl, type) {
  if (type === gl.FLOAT) return Float32Array;
  if (type === gl.BYTE) return Int8Array;
  if (type === gl.UNSIGNED_BYTE) return Uint8Array;
  if (type === gl.SHORT) return Int16Array;
  if (type === gl.UNSIGNED_SHORT) return Uint16Array;
  if (type === gl.INT) return Int32Array;
  if (type === gl.UNSIGNED_INT) return Uint32Array;
  throw new Error(`Unsupported GPU attribute type: ${type}`);
}

function gpuArray(gl, attribute) {
  const array = new (arrayType(gl, attribute.type))(attribute.count * attribute.itemSize),
    previous = gl.getParameter(gl.COPY_READ_BUFFER_BINDING);
  gl.bindBuffer(gl.COPY_READ_BUFFER, attribute.buffer);
  gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, array);
  gl.bindBuffer(gl.COPY_READ_BUFFER, previous);
  return array;
}

/**
 * Reads a geometry's source arrays once, from retained CPU attributes or the GPU buffers of an opt-in probe.
 * The caller owns the cache and releases it with its diagnostic copies.
 *
 * @param {WebGL2RenderingContext} gl Context owning any GPU-only attributes.
 * @param {THREE.BufferGeometry} geometry Source geometry.
 * @param {Map<THREE.BufferGeometry, object>} cache Per-probe source-array cache.
 * @returns {{ attributes: Map<string, { array: TypedArray, width: number, itemSize: number, normalized: boolean }>, index: TypedArray | null }}
 *   `width` numbers stored to a vertex, of which the attribute draws `itemSize`.
 */
export function sourceArrays(gl, geometry, cache) {
  let held = cache.get(geometry);
  if (held) return held;
  const attributes = new Map();
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    const { store, array: held, width } = attributeStore(attribute),
      array = held ?? (store.isGLBufferAttribute ? gpuArray(gl, store) : null);
    if (!array) throw new Error('A drawn mesh merge needs retained CPU arrays or a GPU buffer');
    attributes.set(name, { array, width, itemSize: attribute.itemSize, normalized: attribute.normalized });
  }
  let index = null;
  if (geometry.index) {
    const attribute = geometry.index,
      array = attribute.array ?? (attribute.isGLBufferAttribute ? gpuArray(gl, attribute) : null);
    if (!array) throw new Error('A drawn mesh merge needs a retained CPU index or a GPU buffer');
    index = array;
  }
  held = { attributes, index };
  cache.set(geometry, held);
  return held;
}

/**
 * Compacts the submitted index/vertex ranges of one mesh into a new ordinary geometry in a destination parent's coordinates.
 * Every source attribute and its typed representation is preserved. This is an opt-in probe snapshot, not a production copy.
 *
 * @param {THREE.WebGLRenderer} renderer Renderer owning GPU-only buffers.
 * @param {THREE.Mesh} mesh Source mesh.
 * @param {object} options
 * @param {Array<Array<number>>} options.ranges Submitted `[start, count]` ranges, in source index order.
 * @param {THREE.Object3D} options.parent Destination coordinate frame.
 * @param {Map<THREE.BufferGeometry, object>} options.cache Source-array cache shared by related snapshots.
 * @param {THREE.Matrix4} options.relative Scratch matrix reused by the caller.
 * @returns {{ geometry: THREE.BufferGeometry, triangles: number } | null} Null for an empty snapshot.
 */
export function copyDrawnRanges(renderer, mesh, { ranges, parent, cache, relative }) {
  const source = sourceArrays(renderer.getContext(), mesh.geometry, cache),
    sourcePosition = source.attributes.get('position'),
    sourceVertices = sourcePosition.array.length / sourcePosition.width,
    held = source.index ? source.index.length : sourceVertices,
    corners = [];
  for (const [start, count] of ranges) {
    const first = Math.max(0, start),
      end = Math.min(held, first + count);
    for (let at = first; at < end; at++) corners.push(source.index ? source.index[at] : at);
  }
  if (!corners.length) return null;
  const used = [],
    remap = new Map(),
    indices = new Array(corners.length);
  for (let at = 0; at < corners.length; at++) {
    const old = corners[at];
    let next = remap.get(old);
    if (next === undefined) {
      next = used.length;
      remap.set(old, next);
      used.push(old);
    }
    indices[at] = next;
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, attribute] of source.attributes) {
    const width = attribute.width,
      array = new attribute.array.constructor(used.length * width);
    for (let at = 0; at < used.length; at++)
      for (let component = 0; component < width; component++) array[at * width + component] = attribute.array[used[at] * width + component];
    geometry.setAttribute(name, attributeOver(array, width, attribute.itemSize, attribute.normalized));
  }
  const IndexArray = used.length > 65535 ? Uint32Array : Uint16Array;
  geometry.setIndex(new THREE.BufferAttribute(new IndexArray(indices), 1));
  relative.copy(mesh.matrixWorld).premultiply(new THREE.Matrix4().copy(parent.matrixWorld).invert());
  geometry.applyMatrix4(relative);
  return { geometry, triangles: indices.length / 3 };
}

function drawable(mesh, ranges) {
  const batchView = mesh.parent?.isPieceBatch === true;
  return (
    ranges &&
    mesh.material?.isMaterial &&
    !mesh.material.transparent &&
    !mesh.material.transmission &&
    mesh.material.depthWrite &&
    !mesh.isSkinnedMesh &&
    !mesh.isInstancedMesh &&
    !mesh.isBatchedMesh &&
    (mesh.isPieceBatch || batchView || (mesh.children.length === 0 && mesh.onBeforeRender === THREE.Object3D.prototype.onBeforeRender))
  );
}

/**
 * Merge one main-camera snapshot of ordinary meshes and existing piece batches, including GPU-only geometry. Each source is
 * compacted to the ranges its snapshot actually drew, so unused batch capacity and culled pieces are not introduced. Sources
 * are grouped by exact material and main-pass state. The merged meshes cast no shadows: the probe leaves the original meshes on
 * a shadow-only layer, which keeps every original shadow submission and avoids deleting geometry the main camera did not draw.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer Renderer owning any GPU-only buffers.
 * @param {THREE.Mesh[]} options.meshes Candidate meshes.
 * @param {Map<THREE.Mesh, Array<Array<number>>>} options.snapshots Each mesh's drawn index/vertex ranges.
 * @param {THREE.Object3D} options.parent Destination parent whose coordinates the merged geometry uses.
 * @returns {Array<{ mesh: THREE.Mesh, sources: THREE.Mesh[], sourceTriangles: number, mergedTriangles: number }>}
 */
export function mergeDrawnMeshes({ renderer, meshes, snapshots, parent }) {
  const cache = new Map(),
    buckets = new Map(),
    relative = new THREE.Matrix4();
  for (const mesh of meshes) {
    const ranges = snapshots.get(mesh);
    if (!drawable(mesh, ranges)) continue;
    const drawn = copyDrawnRanges(renderer, mesh, { ranges, parent, cache, relative });
    if (!drawn) continue;
    const key = [mesh.material.id, mesh.receiveShadow, mesh.layers.mask, mesh.renderOrder, geometryMergeLayout(drawn.geometry)].join(':');
    let bucket = buckets.get(key);
    if (!bucket) buckets.set(key, (bucket = { sources: [], geometries: [], sourceTriangles: 0 }));
    bucket.sources.push(mesh);
    bucket.geometries.push(drawn.geometry);
    bucket.sourceTriangles += drawn.triangles;
  }

  const groups = [];
  for (const bucket of buckets.values()) {
    if (bucket.sources.length < 2) {
      for (const geometry of bucket.geometries) geometry.dispose();
      continue;
    }
    groups.push(
      mergedGroup(bucket.sources, bucket.geometries, {
        name: 'drawn mesh group',
        castShadow: false,
        sourceTriangles: bucket.sourceTriangles,
      }),
    );
  }
  return groups;
}
