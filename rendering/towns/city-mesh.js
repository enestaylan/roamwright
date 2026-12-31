/**
 * The faces of a town of today (`CityFaces`, geometry/builder/city-surface.js) as three.js takes them: a geometry for a batch, or a mesh.
 *
 * ```js
 * const faces = new CityFaces();
 * buildFitting(faces, { kind: 'bench', x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.4 });
 * scene.add(cityMesh(faces, createCityMaterial(cityUniforms())));
 * ```
 *
 * @level matter
 * @need the faces of a town of today as a mesh of their own
 * @module
 */

import * as THREE from 'three';
import { cardOnly } from '../../geometry/rooms/card-only.js';
import { fillQuadIndices } from '../../geometry/meshes/quad-parts.js';

const SHORT = 16383; // faces whose corners two bytes can number: 65535 itself ends a strip on the card

/**
 * Makes a geometry of whole faces, four corners to each and without an index, as `createPieceBatch` takes it.
 *
 * @param {ReturnType<import('../../geometry/builder/city-surface.js').CityFaces['parts']>} parts The faces.
 * @returns {THREE.BufferGeometry} With `position`, `normal`, `aPaint`, `aAlong` and `aKind`, which `createCityMaterial` and
 *   `createCityGlass` read.
 */
export function cityGeometry({ position, normal, paint, along, kind, sphere, box }) {
  const geometry = new THREE.BufferGeometry(),
    [x, y, z, radius] = sphere;
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true));
  geometry.setAttribute('aPaint', new THREE.BufferAttribute(paint, 4, true));
  geometry.setAttribute('aAlong', new THREE.BufferAttribute(along, 2));
  geometry.setAttribute('aKind', new THREE.BufferAttribute(kind, 4));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y, z), radius);
  if (box) geometry.boundingBox = new THREE.Box3(new THREE.Vector3(box[0], box[1], box[2]), new THREE.Vector3(box[3], box[4], box[5]));
  return geometry;
}

/**
 * Makes a mesh of its own of some faces, for what moves or stands outside a quarter's batches. It throws a shadow and takes one. The page lets go of
 * its arrays once the card has them.
 *
 * @param {import('../../geometry/builder/city-surface.js').CityFaces | object} faces The faces, or what `parts()` made of them, as the makers of landmarks give it, or `sharedCorners` of that.
 * @param {THREE.Material} material One of the town's own (`createCityMaterial`).
 * @returns {THREE.Mesh} The mesh.
 */
export function cityMesh(faces, material) {
  const isOwn = typeof faces.parts === 'function', // made here, for this mesh alone
    parts = isOwn ? faces.parts() : faces,
    index = parts.index ?? fillQuadIndices(new (parts.faces > SHORT ? Uint32Array : Uint16Array)(parts.faces * 6), 0, parts.faces),
    geometry = cityGeometry(parts);
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  const mesh = new THREE.Mesh(cardOnly(geometry, { isOwn }), material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
