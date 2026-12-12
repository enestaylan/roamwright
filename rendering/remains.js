/**
 * Draws remains gathered by `createRemains` (`geometry/remains.js`): one `THREE.InstancedMesh` to a shape, each piece an
 * instance with its own colour, so a field or a trench of thousands of bones is a few draw calls and a few kilobytes of
 * instances instead of a merged mesh of every vertex.
 * @module
 */

import * as THREE from 'three';
import { markStill } from './still-casters.js';

const WHITE = 1;
// The tag a piece's vertices carry (`aTag`, read by the kit's weathered surfaces as `position.y - aTag`, its height up a wall): a
// piece's own position is about its middle, so untagged it reads as the foot of a wall, damp and grimed near black. Tagged this far
// down it reads as metres up a clean face, its own colour.
const CLEAN_TAG = -100;

/**
 * Makes the instanced meshes of `remains` under `parent` and empties `remains`. Each mesh stands at `origin` and its instances
 * are placed relative to it, so pieces far from the world's middle keep their precision in single floats. A material that reads
 * vertex colours is given each shape with white vertex colours (a copy of the shape owned by its mesh), so the instance's colour
 * is the piece's, and a tag (`aTag`) that keeps a weathering surface from reading the piece as a wall's damp foot.
 * @param {ReturnType<import('../geometry/remains.js').createRemains>} remains
 * @param {object} o
 * @param {THREE.Object3D} o.parent
 * @param {THREE.Material} o.material A material whose program reads the instance's matrix and colour (a world's instanced twin).
 * @param {{ x: number, y?: number, z: number }} [o.origin] Where the meshes stand, metres.
 * @param {boolean} [o.castShadow=false]
 * @param {boolean} [o.receiveShadow=true]
 * @param {string} [o.name='remains']
 * @returns {THREE.InstancedMesh[]}
 */
export function remainsMeshes(
  remains,
  { parent, material, origin = { x: 0, y: 0, z: 0 }, castShadow = false, receiveShadow = true, name = 'remains' },
) {
  const meshes = [],
    ox = origin.x,
    oy = origin.y ?? 0,
    oz = origin.z;
  for (const { geometry, count, matrices, colors } of remains.shapes()) {
    let shape = geometry;
    if (material.vertexColors) {
      shape = geometry.clone();
      shape.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(shape.attributes.position.count * 3).fill(WHITE), 3));
      shape.setAttribute('aTag', new THREE.Float32BufferAttribute(new Float32Array(shape.attributes.position.count).fill(CLEAN_TAG), 1));
    }
    const mesh = new THREE.InstancedMesh(shape, material, count),
      placed = mesh.instanceMatrix.array;
    placed.set(matrices);
    for (let i = 0; i < count; i++) {
      placed[i * 16 + 12] = matrices[i * 16 + 12] - ox;
      placed[i * 16 + 13] = matrices[i * 16 + 13] - oy;
      placed[i * 16 + 14] = matrices[i * 16 + 14] - oz;
    }
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(colors), 3);
    mesh.name = name;
    mesh.position.set(ox, oy, oz);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    if (castShadow) markStill(mesh); // put in place once (still-casters.js)
    mesh.computeBoundingSphere();
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    parent.add(mesh);
    meshes.push(mesh);
  }
  remains.release();
  return meshes;
}
