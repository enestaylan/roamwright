/**
 * Draws remains gathered by `createRemains` (`geometry/props/remains.js`): one `THREE.InstancedMesh` to a shape, each piece an
 * instance with its own colour, so a field or a trench of thousands of bones is a few draw calls and a few kilobytes of
 * instances instead of a merged mesh of every vertex.
 *
 * ```js
 * const remains = createRemains(),
 *   tone = [0.8, 0.78, 0.72];
 * femur(remains, createUnitShapes(), [0, 0.05, 0], [0.5, 0.05, 0.3], { radius: 0.03, tone });
 * skull(remains, createUnitShapes(), { x: 0, y: 0.1, z: -1, scale: 0.15, yaw: 2.1, tone, dark: [0.05, 0.04, 0.04] });
 * remainsMeshes(remains, { parent: scene, material });
 * ```
 *
 * @level place
 * @need thousands of bones and skulls on an old battlefield, in a few draws
 * @module
 */

import * as THREE from 'three';
import { drawAsFamily } from '../../geometry/builder/instances.js';
import { markStill } from '../../geometry/meshes/still-mark.js';
import { enterStone, stoneFamily } from '../../geometry/stones/stone-family.js';

const WHITE = 1;
// The tag a piece's vertices carry (`aTag`, read by the kit's weathered surfaces as `position.y - aTag`, its height up a wall): a
// piece's own position is about its middle, so untagged it reads as the foot of a wall, damp and grimed near black. Tagged this far
// down it reads as metres up a clean face, its own colour.
const CLEAN_TAG = -100;

// A shape with what a kit's vertex-coloured material reads: a colour, white but for a stone's own greys, and a clean tag.
function kitShape(geometry, isStone) {
  const shape = geometry.clone(),
    { count } = shape.attributes.position;
  if (!isStone || !shape.attributes.color)
    shape.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(count * 3).fill(WHITE), 3));
  shape.setAttribute('aTag', new THREE.Float32BufferAttribute(new Float32Array(count).fill(CLEAN_TAG), 1));
  return shape;
}

/**
 * Makes the instanced meshes of `remains` under `parent` and empties `remains`. Each mesh stands at `origin` and its instances
 * are placed relative to it, so pieces far from the world's middle keep their precision in single floats. A material that reads
 * vertex colours is given each shape with white vertex colours (a copy of the shape owned by its mesh), so the instance's colour
 * is the piece's, and a tag (`aTag`) that keeps a weathering surface from reading the piece as a wall's damp foot.
 * @param {ReturnType<import('../../geometry/props/remains.js').createRemains>} remains
 * @param {object} options
 * @param {THREE.Object3D} options.parent
 * @param {THREE.Material} options.material A material whose program reads the instance's matrix and colour (a world's instanced twin).
 * @param {{ x: number, y?: number, z: number }} [options.origin] Where the meshes stand, metres.
 * @param {boolean} [options.castShadow=false]
 * @param {boolean} [options.receiveShadow=true]
 * @param {string} [options.name='remains']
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
    const { kind, kin } = stoneFamily(geometry),
      shape = material.vertexColors ? kitShape(geometry, !!kind) : geometry;
    if (kind && shape !== geometry) enterStone(shape, kind, () => kin.slice(1).map(stone => kitShape(stone, true)));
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
    drawAsFamily(mesh); // gravel and cinders, not one stone over and over
    if (castShadow) mesh.traverse(markStill); // put in place once (still-casters.js)
    mesh.computeBoundingSphere();
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    parent.add(mesh);
    meshes.push(mesh);
  }
  remains.release();
  return meshes;
}
