/**
 * Frees what a place held on the graphics card when it is left, and leaves alone what other places share.
 *
 * ```js
 * const crate = new THREE.Mesh(markSharedGeometry(geometry), material); // other places draw with this shape too: it stays
 * worldGroup.add(crate);
 * disposeMeshRoots([worldGroup]);
 * ```
 *
 * @level matter
 * @need to free the memory of a place that the visitor has left
 * @module
 */

import { viewSource } from '../../geometry/meshes/geometry-view.js';

// Materials and geometries shared across spaces (e.g. room-kit materials, cached stride casts, pooled shapes),
// kept in WeakSets rather than on `userData` so `.clone()` never inherits the shared mark.
const sharedMaterialMarks = new WeakSet();
const sharedGeometryMarks = new WeakSet();

/**
 * Mark `material` as shared across spaces so {@link disposeMeshRoots} and {@link disposeUniqueMeshRoots}
 * leave it (and its compiled GPU program) intact when one space's meshes are released.
 *
 * @template {THREE.Material} T
 * @param {T} material
 * @returns {T}
 */
export function markSharedMaterial(material) {
  if (material) sharedMaterialMarks.add(material);
  return material;
}

/**
 * Mark `geometry` as shared across spaces (for example a cached stride cast or reusable shape whose CPU
 * attribute arrays may already have been released on upload) so {@link disposeMeshRoots} and
 * {@link disposeUniqueMeshRoots} leave its GPU buffers intact when one space's meshes are released.
 *
 * @template {THREE.BufferGeometry} T
 * @param {T} geometry
 * @returns {T}
 */
export function markSharedGeometry(geometry) {
  if (geometry) sharedGeometryMarks.add(geometry);
  return geometry;
}

/**
 * Lets go of a view of another geometry's arrays (`geometryView`): only of what is its own. The geometry it views may be drawn nowhere itself (a kit's shape, a look of a crowd): its arrays stay on
 * the card for it and for every other view, which could not send them again. One that is no view goes whole.
 *
 * @param {THREE.BufferGeometry} geometry
 * @param {Set<THREE.BufferAttribute>} [kept] Attributes of others that stay too.
 */
export function disposeView(geometry, kept = new Set()) {
  const source = viewSource(geometry);
  if (source) {
    for (const name in geometry.attributes) {
      const attribute = geometry.attributes[name];
      if (kept.has(attribute) || Object.values(source.attributes).includes(attribute)) geometry.deleteAttribute(name);
    }
    geometry.setIndex(null);
  }
  geometry.dispose();
}

/**
 * Detach owned roots and release their geometry and instance buffers. Materials are borrowed here.
 * A shared shape can outlive its instances by listing it in `sharedGeometries`; so does a shape a root's mesh draws through a
 * view of its arrays (`geometryView`), which lets go only of what it added to them.
 *
 * @param {THREE.Object3D[]} roots Roots to detach and dispose.
 * @param {Set<THREE.BufferGeometry> | WeakSet<THREE.BufferGeometry>} [sharedGeometries] Geometry to keep.
 * @param {Set<THREE.Material>} [sharedMaterials] Materials to keep; omitting this keeps every material.
 */
export function disposeMeshRoots(roots, sharedGeometries, sharedMaterials) {
  const released = new Set(),
    releasedMaterials = new Set();
  // The attributes and indices the kept geometries draw: a view of a kept geometry's arrays is another geometry holding the
  // same attributes, and disposing it would delete their buffers from the card, which nothing could upload again.
  const keptArrays = new Set();
  // Cached shape kits can use a WeakSet for membership. It cannot be iterated, but its `.has` below still protects each root.
  for (const geometry of sharedGeometries?.[Symbol.iterator] ? sharedGeometries : []) {
    if (geometry.index) keptArrays.add(geometry.index);
    for (const name in geometry.attributes) keptArrays.add(geometry.attributes[name]);
  }
  const viewsKeptArrays = geometry =>
    (!!geometry.index && keptArrays.has(geometry.index)) || Object.values(geometry.attributes).some(attribute => keptArrays.has(attribute));
  function release(mesh) {
    const geometry = mesh.geometry;
    if (mesh.plants) {
      mesh.plants.dispose(); // a batch of plants (plant-batch.js): its material and lists are its own, its plants every batch's
      return;
    }
    if (sharedMaterials && mesh.material) {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials)
        if (!sharedMaterials.has(material) && !sharedMaterialMarks.has(material) && !releasedMaterials.has(material)) {
          releasedMaterials.add(material);
          material.dispose();
        }
    }
    if (mesh.isInstancedMesh) mesh.dispose();
    if (!geometry || released.has(geometry) || sharedGeometries?.has(geometry) || sharedGeometryMarks.has(geometry)) return;
    released.add(geometry);
    if (mesh.isPieceBatch) {
      mesh.free();
      return;
    }
    const source = viewSource(geometry);
    if (!source) {
      if (!viewsKeptArrays(geometry)) geometry.dispose();
      return;
    }
    disposeView(geometry, keptArrays);
  }
  for (let childIndex = roots.length - 1; childIndex >= 0; childIndex--) {
    const root = roots[childIndex];
    root.removeFromParent();
    root.traverse(release);
  }
}

/** What the rest of `scene` draws: for `sharedGeometries` and `sharedMaterials` once the roots to let go have left it. */
function stillDrawn(scene) {
  const geometries = new Set(),
    materials = new Set();
  scene.traverse(object => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.material) {
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
    }
  });
  return { geometries, materials };
}

/**
 * Dispose resources private to `roots`, preserving geometry and materials still referenced by the rest of `scene`.
 * Textures are shared separately and are not disposed. Use this for a space whose other instances may remain in one scene.
 *
 * @param {THREE.Object3D[]} roots Roots to detach and dispose.
 * @param {THREE.Scene} scene Scene to scan for surviving references after the roots are detached.
 */
export function disposeUniqueMeshRoots(roots, scene) {
  const own = [...roots];
  for (const root of own) root.removeFromParent();
  const { geometries, materials } = stillDrawn(scene);
  disposeMeshRoots(own, geometries, materials);
}

/**
 * The geometry the rest of `scene` still draws, to keep while roots whose materials are borrowed are disposed: the caller
 * takes its roots out of the scene first.
 *
 * @param {THREE.Object3D} scene Scene to scan.
 * @returns {Set<THREE.BufferGeometry>} Geometry no root may take with it.
 */
export function drawnGeometry(scene) {
  return stillDrawn(scene).geometries;
}
