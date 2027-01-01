/**
 * The opaque parts of all the doors in one building. The same material can draw many frames
 * and moving leaves at once, in the view and in the shadow of a light.
 * @level part
 * @module
 */
import * as THREE from 'three';
import { lightEvenly } from './late-light.js';

const FIRST = 16, // parts, enough for a few doors
  grow = count => Math.ceil(count * 1.35);

function groupOf(parent, material, vertices, indices) {
  const mesh = new THREE.BatchedMesh(FIRST, grow(vertices), grow(indices), material);
  mesh.name = 'door parts';
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.visible = false;
  // A leaf that opens may leave the old bounds. Three tests each part in its own up-to-date position.
  mesh.frustumCulled = false;
  mesh.sortObjects = false;
  parent.add(mesh);
  return { mesh, shown: 0, vertices: 0, indices: 0 };
}

function addPart(batch, geometry) {
  const { mesh } = batch,
    { count: vertices } = geometry.attributes.position,
    { count: indices } = geometry.index;
  batch.vertices += vertices;
  batch.indices += indices;
  if (mesh.unusedVertexCount < vertices || mesh.unusedIndexCount < indices) mesh.setGeometrySize(grow(batch.vertices), grow(batch.indices));
  if (mesh.instanceCount === mesh.maxInstanceCount) mesh.setInstanceCount(mesh.maxInstanceCount * 2);
  const id = mesh.addGeometry(geometry),
    instance = mesh.addInstance(id),
    { vertexStart } = mesh.getGeometryRangeAt(id);
  mesh.visible = true;
  batch.shown++;
  return {
    move: matrix => mesh.setMatrixAt(instance, matrix),
    show(visible) {
      if (mesh.getVisibleAt(instance) === visible) return;
      mesh.setVisibleAt(instance, visible);
      batch.shown += visible ? 1 : -1;
      mesh.visible = batch.shown > 0;
    },
    // The store may have grown since this light was asked for. Its offset stays the same.
    light(name, values) {
      const target = mesh.geometry.attributes[name],
        start = vertexStart * target.itemSize;
      target.array.set(values, start);
      target.addUpdateRange(start, values.length);
      target.needsUpdate = true;
    },
  };
}

/**
 * Share draws by material and vertex layout, retaining per-part visibility and both sides' baked light.
 * @param {THREE.Group} parent The building's local frame.
 * @returns {{ add: (geometry: THREE.BufferGeometry, material: THREE.Material) => object, dispose: () => void }} Add the opaque parts as each door is hung and dispose with the building.
 */
export function createDoorBatches(parent) {
  const groups = new Map();
  return {
    add(geometry, material) {
      const layout = Object.entries(geometry.attributes).map(([name, a]) =>
          [name, a.itemSize, a.normalized, a.array.constructor.name].join(':'),
        ),
        key = [material.id, ...layout].join('|');
      let batch = groups.get(key);
      if (!batch) {
        batch = groupOf(parent, material, geometry.attributes.position.count, geometry.index.count);
        groups.set(key, batch);
      }
      lightEvenly(geometry);
      return addPart(batch, geometry);
    },
    dispose() {
      for (const { mesh } of groups.values()) {
        mesh.removeFromParent();
        mesh.dispose();
      }
      groups.clear();
    },
  };
}
