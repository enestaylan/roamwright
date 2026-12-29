/**
 * Earth roads and foot trails as strips laid over the ground.
 *
 * ```js
 * const road = { w: 4, pts: [[-30, 0], [0, 5], [30, -4]] };
 * const [mesh] = layRoads({
 *   ...{ roads: [road], parent: scene, ground: groundAt, material: () => material },
 *   ...{ soil: () => ({ r: 0.3, g: 0.24, b: 0.17 }), verge: () => ({ r: 0.2, g: 0.25, b: 0.1 }) },
 * });
 * ```
 *
 * @level place
 * @need earth roads and foot trails that follow the ground from place to place
 * @module
 */

import * as THREE from 'three';
import { roadRibbon } from '../../geometry/towns/road-ribbon.js';
import { RENDER_LAYERS } from '../gpu/context.js';

/**
 * Lay earth roads over the ground: a ribbon to each (`roadRibbon`), draped on the terrain and drawn by the earth's
 * material (a foot trail's by the foot trail's) unless the road carries a laid surface of its own.
 *
 * @param {object} options
 * @param {object[]} options.roads - The roads, as `roadRibbon` takes them.
 * @param {import('three').Object3D} options.parent - What the meshes join.
 * @param {(x: number, z: number) => number} options.ground - The terrain's height at a place, in metres.
 * @param {(x: number, z: number) => { r: number, g: number, b: number }} options.soil - The soil's colour at a place, linear.
 * @param {(x: number, z: number) => { r: number, g: number, b: number }} options.verge - The verge's colour at a place, linear.
 * @param {(x: number, z: number) => number} [options.wear] - How far the ground holds a trodden foot trail, 0 to 1
 *   (`roadRibbon`'s `readers.wear`).
 * @param {(kind: 'earth' | 'foot') => import('three').Material} options.material - Makes the earth roads' material, or the
 *   foot trails', once a laying for each kind the roads need.
 * @param {boolean} [options.unmirrored=false] - Exclude flat earth road ribbons from planar water reflections.
 * @returns {import('three').Mesh[]} The roads' meshes, in the order of the roads.
 */
export function layRoads({ roads, parent, ground, soil, verge, wear, material, unmirrored = false }) {
  const made = {},
    meshes = [];
  for (const way of roads) {
    const kind = way.foot ? 'foot' : 'earth',
      { position, normal, color, road, verge: vergeColour, index } = roadRibbon(way, { ground, soil, verge, wear });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(color, 4));
    geometry.setAttribute('road', new THREE.BufferAttribute(road, 4));
    geometry.setAttribute('verge', new THREE.BufferAttribute(vergeColour, 3));
    geometry.setIndex(index);
    geometry.computeBoundingBox();
    const mesh = new THREE.Mesh(geometry, way.surface ?? (made[kind] ??= material(kind)));
    mesh.receiveShadow = true;
    mesh.renderOrder = 2;
    mesh.matrixAutoUpdate = false;
    if (unmirrored && !way.surface) mesh.layers.set(RENDER_LAYERS.unmirrored);
    parent.add(mesh);
    meshes.push(mesh);
  }
  return meshes;
}
