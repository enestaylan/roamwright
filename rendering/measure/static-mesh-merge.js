/**
 * Static meshes merged by exact material, for the draw-work probe (`perf-probe-draws.js`) to price per-draw work by turns against the
 * same triangles drawn as fewer submissions. A diagnostic, not a production path: on a phone draw calls hardly count, so nothing is
 * merged for a phone's sake.
 *
 * @level page
 * @module
 */

import * as THREE from 'three';
import { attributeOver, attributeStore } from '../../geometry/meshes/geometry-view.js';

function fullGeometry(mesh) {
  const geometry = mesh.geometry,
    position = geometry?.getAttribute('position');
  if (!position?.array || geometry.morphAttributes.position || geometry.drawRange.start !== 0) return false;
  if (Object.values(geometry.attributes).some(attribute => !attribute.array) || (geometry.index && !geometry.index.array)) return false;
  const held = geometry.index ? geometry.index.count : position.count;
  return geometry.drawRange.count >= held;
}

/**
 * A string describing the exact attribute constructors, sizes and normalization a compatible merge must preserve.
 *
 * @param {THREE.BufferGeometry} geometry The geometry.
 * @returns {string} Equal strings may be merged.
 */
export function geometryMergeLayout(geometry) {
  return Object.entries(geometry.attributes)
    .map(([name, attribute]) => {
      const { array, width } = attributeStore(attribute);
      return `${name}:${array.constructor.name}:${width}:${attribute.itemSize}:${attribute.normalized}`;
    })
    .sort()
    .join('|');
}

/** Whether a mesh has one material, no custom rendering behaviour or children, and complete CPU geometry arrays. */
export function staticMeshMergeEligible(mesh) {
  return (
    mesh?.isMesh &&
    !mesh.isSkinnedMesh &&
    !mesh.isInstancedMesh &&
    !mesh.isBatchedMesh &&
    !mesh.isPieceBatch &&
    mesh.material?.isMaterial &&
    mesh.children.length === 0 &&
    mesh.onBeforeRender === THREE.Object3D.prototype.onBeforeRender &&
    mesh.onBeforeShadow === THREE.Object3D.prototype.onBeforeShadow &&
    fullGeometry(mesh)
  );
}

/**
 * Merge geometries with identical attribute layouts. Typed arrays retain their exact representation; only the index width grows
 * when the combined vertex count needs it. The caller checks compatibility with {@link geometryMergeLayout} first.
 *
 * @param {THREE.BufferGeometry[]} geometries Compatible source geometries.
 * @returns {THREE.BufferGeometry} A new geometry sharing no source arrays.
 */
export function mergeCompatibleGeometries(geometries) {
  const first = geometries[0],
    merged = new THREE.BufferGeometry(),
    vertices = geometries.reduce((sum, geometry) => sum + geometry.getAttribute('position').count, 0);
  for (const [name, firstAttribute] of Object.entries(first.attributes)) {
    const stored = geometry => attributeStore(geometry.getAttribute(name)).array,
      length = geometries.reduce((sum, geometry) => sum + stored(geometry).length, 0),
      array = new (stored(first).constructor)(length);
    let offset = 0;
    for (const geometry of geometries) {
      const source = stored(geometry);
      array.set(source, offset);
      offset += source.length;
    }
    merged.setAttribute(
      name,
      attributeOver(array, attributeStore(firstAttribute).width, firstAttribute.itemSize, firstAttribute.normalized),
    );
  }
  if (first.index) {
    const length = geometries.reduce((sum, geometry) => sum + geometry.index.count, 0),
      IndexArray = vertices > 65535 ? Uint32Array : first.index.array.constructor,
      index = new IndexArray(length);
    let offset = 0,
      vertexOffset = 0;
    for (const geometry of geometries) {
      for (let at = 0; at < geometry.index.count; at++) index[offset++] = geometry.index.array[at] + vertexOffset;
      vertexOffset += geometry.getAttribute('position').count;
    }
    merged.setIndex(new THREE.BufferAttribute(index, 1));
  }
  return merged;
}

/**
 * One merged mesh for a group of sources: their compatible geometries merged (and then disposed) under the first source's
 * material and draw state.
 *
 * @param {THREE.Mesh[]} sources Meshes the group stands in for; the first gives the material and draw state.
 * @param {THREE.BufferGeometry[]} geometries Their geometries in the destination's coordinates, disposed here once merged.
 * @param {object} options
 * @param {string} options.name The merged mesh's name.
 * @param {boolean} options.castShadow Whether the merged mesh casts shadows.
 * @param {number} options.sourceTriangles Triangles the sources drew.
 * @returns {{ mesh: THREE.Mesh, sources: THREE.Mesh[], sourceTriangles: number, mergedTriangles: number }}
 */
export function mergedGroup(sources, geometries, { name, castShadow, sourceTriangles }) {
  const first = sources[0],
    geometry = mergeCompatibleGeometries(geometries);
  for (const copy of geometries) copy.dispose();
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  const mesh = new THREE.Mesh(geometry, first.material);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = first.receiveShadow;
  mesh.layers.mask = first.layers.mask;
  mesh.renderOrder = first.renderOrder;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  return { mesh, sources, sourceTriangles, mergedTriangles: (geometry.index?.count ?? geometry.getAttribute('position').count) / 3 };
}

/**
 * Merge static meshes that share the exact same material and equivalent draw state, within each original parent or one supplied
 * destination parent. Each returned group owns a new
 * geometry in the parent's local coordinates; the source geometries and materials are left untouched. Groups with incompatible
 * attribute layouts stay separate, and ineligible, released-CPU-array or singleton meshes are omitted. The caller decides when sources are hidden,
 * where merged meshes are attached, and when the new geometries are disposed.
 *
 * @param {THREE.Mesh[]} meshes Static meshes at their current world transforms.
 * @param {object} [options]
 * @param {THREE.Object3D} [options.parent=null] Optional common destination. With it, meshes from different source parents are
 *   merged into that parent's coordinates; without it, only meshes already sharing a parent can join a group.
 * @returns {Array<{ mesh: THREE.Mesh, sources: THREE.Mesh[], sourceTriangles: number, mergedTriangles: number }>}
 */
export function mergeStaticMeshes(meshes, { parent = null } = {}) {
  const buckets = new Map();
  for (const mesh of meshes) {
    if (!staticMeshMergeEligible(mesh) || !(parent || mesh.parent)) continue;
    const geometry = mesh.geometry,
      key = [
        parent?.id ?? mesh.parent.id,
        mesh.material.id,
        mesh.castShadow,
        mesh.receiveShadow,
        mesh.layers.mask,
        mesh.renderOrder,
        geometry.index ? geometry.index.array.constructor.name : 'none',
        geometryMergeLayout(geometry),
      ].join(':');
    const bucket = buckets.get(key) ?? [];
    bucket.push(mesh);
    buckets.set(key, bucket);
  }

  const groups = [];
  for (const sources of buckets.values()) {
    if (sources.length < 2) continue;
    const first = sources[0],
      inverseParent = new THREE.Matrix4().copy((parent ?? first.parent).matrixWorld).invert(),
      transformed = [],
      relative = new THREE.Matrix4();
    let sourceTriangles = 0;
    for (const source of sources) {
      relative.copy(source.matrixWorld).premultiply(inverseParent);
      transformed.push(source.geometry.clone().applyMatrix4(relative));
      sourceTriangles += (source.geometry.index?.count ?? source.geometry.getAttribute('position').count) / 3;
    }
    groups.push(mergedGroup(sources, transformed, { name: 'static mesh group', castShadow: first.castShadow, sourceTriangles }));
  }
  return groups;
}
