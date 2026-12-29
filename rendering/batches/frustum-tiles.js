/**
 * A large static mesh drawn in tiles that the frustum test culls one by one (`geometry/meshes/triangle-tiles.js` splits it). Every tile
 * is its own geometry with its own bounds, but all of them read the source's attribute buffers and one reordered index, each
 * through its own draw range: the card holds the vertices and the triangles once, as before the split.
 *
 * The tiles share their buffers, so they are made, drawn and let go of together: disposing one disposes the buffers of all.
 *
 * ```js
 * const plain = tiledMesh(new THREE.PlaneGeometry(900, 900, 200, 200), new THREE.MeshStandardMaterial());
 * ```
 *
 * @level part
 * @need one wide still mesh of which only what is in view is drawn
 * @module
 */

import * as THREE from 'three';
import { TILE_POINTS, TILE_TRIANGLES, tilePoints, tileTrianglesWork } from '../../geometry/meshes/triangle-tiles.js';
import { atOnce, inBreaths } from '../../runtime/frames/in-steps.js';

/**
 * A geometry's triangles as tile geometries sharing its attributes (the same `BufferAttribute`s, uploaded once) and one new
 * index, each with its draw range and its own bounding box and sphere; a geometry with no index is given one, its triangles'
 * corners in order (the card then holds an index it did not before). Call it before the geometry's arrays are let go
 * (`cardOnly` releases them on upload). A geometry with no more triangles than a tile holds, or whose positions are not on the
 * page as a plain attribute, comes back alone.
 * @param {THREE.BufferGeometry} geometry - Static.
 * @param {object} [options]
 * @param {number} [options.maxTriangles=TILE_TRIANGLES] - The most triangles a tile holds.
 * @returns {THREE.BufferGeometry[]}
 */
export function tileGeometry(geometry, options) {
  return atOnce(tileGeometryWork(geometry, options));
}

/**
 * The same in steps (`runtime/frames/in-steps.js`), for who cuts while a page runs.
 * @param {THREE.BufferGeometry} geometry Static.
 * @param {object} [options]
 * @param {number} [options.maxTriangles=TILE_TRIANGLES] The most triangles a tile holds.
 * @returns {Generator<void, THREE.BufferGeometry[]>} At its end the tiles.
 */
export function* tileGeometryWork(geometry, { maxTriangles = TILE_TRIANGLES } = {}) {
  const position = geometry.attributes.position;
  if (!position?.array || position.isInterleavedBufferAttribute) return [geometry];
  if (geometry.index ? !geometry.index.array : position.count / 3 <= maxTriangles) return [geometry];
  const source = geometry.index ?? cornersInOrder(position);
  if (source.count / 3 <= maxTriangles) return [geometry];
  const range = geometry.drawRange,
    { index, tiles } = yield* tileTrianglesWork(source.array, position.array, {
      maxTriangles,
      start: range.start,
      count: Math.min(range.count, source.count - range.start),
    }),
    shared = new THREE.BufferAttribute(index, 1);
  shared.onUploadCallback = source.onUploadCallback; // a source made card-only lets go of the new index on upload, as of its own
  return tiles.map(tile => {
    const part = new THREE.BufferGeometry();
    for (const name in geometry.attributes) part.setAttribute(name, geometry.attributes[name]);
    part.setIndex(shared);
    part.setDrawRange(tile.start, tile.count);
    part.boundingBox = new THREE.Box3(new THREE.Vector3(...tile.min), new THREE.Vector3(...tile.max));
    part.boundingSphere = part.boundingBox.getBoundingSphere(new THREE.Sphere());
    return part;
  });
}

// An index for a geometry with none: its vertices in order, three to a triangle, let go on upload as its positions are.
function cornersInOrder(position) {
  const count = position.count,
    array = count <= 65536 ? new Uint16Array(count) : new Uint32Array(count);
  for (let k = 0; k < count; k++) array[k] = k;
  const index = new THREE.BufferAttribute(array, 1);
  index.onUploadCallback = position.onUploadCallback;
  return index;
}

/**
 * A mesh in tiles: a group of meshes, one to each of {@link tileGeometry}'s tiles, all in `material` and never moving
 * (`matrixAutoUpdate` off). Set the group's place before adding it, or move the tiles together through it.
 * @param {THREE.BufferGeometry} geometry - Indexed, static.
 * @param {THREE.Material | THREE.Material[]} material
 * @param {object} [options]
 * @param {number} [options.maxTriangles=TILE_TRIANGLES] - The most triangles a tile holds.
 * @param {(mesh: THREE.Mesh) => void} [options.each] - Called with each tile's mesh as it is made (layers, render order, shadows).
 * @returns {THREE.Group}
 */
export function tiledMesh(geometry, material, options) {
  return atOnce(tiledMeshWork(geometry, material, options));
}

// The same in steps (runtime/frames/in-steps.js).
function* tiledMeshWork(geometry, material, { maxTriangles = TILE_TRIANGLES, each = null } = {}) {
  const group = new THREE.Group();
  for (const part of yield* tileGeometryWork(geometry, { maxTriangles })) {
    const mesh = new THREE.Mesh(part, material);
    mesh.matrixAutoUpdate = false;
    each?.(mesh);
    group.add(mesh);
  }
  return group;
}

/**
 * An instanced mesh of many instances spread over a wide ground (scrub over a plain, stones over a field) as instanced meshes of
 * nearby instances, each with its own bound, so the frustum test of every camera (the view's, a shadow's, a mirror's) leaves out
 * the tiles it does not take in: one instanced mesh has one bound round all its instances and is drawn whole from anywhere in
 * it. The tiles share the mesh's geometry and material and draw its instances with their own matrices and colours, the order
 * kept within each tile; its shadow, layer, draw order, culling and name settings are copied. For instances set once: a mesh
 * whose instances are rewritten each frame (a window round the eye, a crowd) is left as it is by its caller. A mesh of no more
 * than `maxInstances` instances is given back as it is.
 * @param {THREE.InstancedMesh} mesh - Its instances written (`count` of them), its matrix where it stands.
 * @param {object} [options]
 * @param {number} [options.maxInstances=TILE_POINTS] - The most instances a tile draws.
 * @returns {THREE.InstancedMesh | THREE.Group} The mesh itself, or a group standing where it stood holding its tiles.
 */
export function tileInstances(mesh, { maxInstances = TILE_POINTS } = {}) {
  const n = mesh.count;
  if (n <= maxInstances) return mesh;
  const matrices = mesh.instanceMatrix.array,
    colours = mesh.instanceColor?.array ?? null,
    points = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    points[i * 3] = matrices[i * 16 + 12];
    points[i * 3 + 1] = matrices[i * 16 + 13];
    points[i * 3 + 2] = matrices[i * 16 + 14];
  }
  const { order, tiles } = tilePoints(points, { maxPoints: maxInstances }),
    group = new THREE.Group();
  group.name = mesh.name;
  group.matrix.copy(mesh.matrix);
  group.matrix.decompose(group.position, group.quaternion, group.scale);
  group.matrixAutoUpdate = mesh.matrixAutoUpdate;
  group.visible = mesh.visible;
  for (const tile of tiles) {
    // kept in their first order within the tile, so overlapping instances draw over one another as they did
    const own = Array.from(order.subarray(tile.start, tile.start + tile.count)).sort((a, b) => a - b),
      part = new THREE.InstancedMesh(mesh.geometry, mesh.material, own.length);
    own.forEach((i, k) => {
      part.instanceMatrix.array.set(matrices.subarray(i * 16, i * 16 + 16), k * 16);
    });
    if (colours) {
      part.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(own.length * 3), 3);
      own.forEach((i, k) => part.instanceColor.array.set(colours.subarray(i * 3, i * 3 + 3), k * 3));
    }
    part.instanceMatrix.setUsage(mesh.instanceMatrix.usage);
    part.name = mesh.name;
    part.castShadow = mesh.castShadow;
    part.receiveShadow = mesh.receiveShadow;
    part.frustumCulled = mesh.frustumCulled;
    part.renderOrder = mesh.renderOrder;
    part.layers.mask = mesh.layers.mask;
    part.matrixAutoUpdate = false;
    part.computeBoundingSphere();
    group.add(part);
  }
  group.updateMatrixWorld(true);
  return group;
}

/**
 * Each still mesh directly under `parent` that is wider than a view (more than `maxTriangles` triangles, neither skinned nor
 * instanced, one material) as a {@link tiledMesh} in its place, among the parent's children where it stood: a merged spread of
 * statics (a town's walls in one draw, the dead over a battlefield) is then drawn only where a camera looks. Its arrays must
 * still be on the page (before its first draw, if they are let go on upload). Its name, matrix, visibility, shadow, layer,
 * draw order and culling settings are copied to every tile.
 * @param {THREE.Object3D} parent
 * @param {object} [options]
 * @param {number} [options.maxTriangles=TILE_TRIANGLES] - The most triangles a tile holds.
 * @returns {THREE.Group[]} The groups put in place of meshes.
 */
export function tileMeshes(parent, options) {
  return atOnce(tileMeshesWork(parent, options));
}

/**
 * The same as {@link tileMeshes} over frames, for a place raised while the page draws: a frame is given back wherever `breathe` asks for
 * one. `parent` stands in no scene meanwhile, or its meshes would be drawn whole and let their arrays go before they are split.
 * @param {THREE.Object3D} parent
 * @param {() => Promise<unknown>} breathe - A builder's breather (`createBreather`, runtime/loading/lazy-sets.js).
 * @param {object} [options] - As {@link tileMeshes}'s.
 * @returns {Promise<THREE.Group[]>} The groups put in place of meshes.
 */
export function tileMeshesPaced(parent, breathe, options) {
  return inBreaths(tileMeshesWork(parent, options), breathe);
}

function* tileMeshesWork(parent, { maxTriangles = TILE_TRIANGLES } = {}) {
  const tiled = [];
  for (const [k, mesh] of parent.children.entries()) {
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh || Array.isArray(mesh.material)) continue;
    const group = yield* tiledMeshWork(mesh.geometry, mesh.material, {
      maxTriangles,
      each: tile => {
        tile.name = mesh.name;
        tile.castShadow = mesh.castShadow;
        tile.receiveShadow = mesh.receiveShadow;
        tile.layers.mask = mesh.layers.mask;
        tile.renderOrder = mesh.renderOrder;
        tile.frustumCulled = mesh.frustumCulled;
      },
    });
    if (group.children.length < 2) continue; // no wider than a tile, or its arrays let go already
    group.name = mesh.name;
    group.matrix.copy(mesh.matrix);
    group.matrix.decompose(group.position, group.quaternion, group.scale);
    group.matrixAutoUpdate = mesh.matrixAutoUpdate;
    group.visible = mesh.visible;
    group.parent = parent;
    parent.children[k] = group;
    mesh.parent = null;
    tiled.push(group);
  }
  for (const group of tiled) group.updateMatrixWorld(true);
  return tiled;
}
