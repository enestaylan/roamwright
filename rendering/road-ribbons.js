import * as THREE from 'three';
import { roadRibbon } from '../geometry/road-ribbon.js';
import { RENDER_LAYERS } from './context.js';

/**
 * Lay earth roads over the ground: a ribbon to each (`roadRibbon`), draped on the terrain and drawn by the earth's
 * material unless the road carries a laid surface of its own.
 *
 * @param {object} options
 * @param {object[]} options.roads - The roads, as `roadRibbon` takes them.
 * @param {import('three').Object3D} options.parent - What the meshes join.
 * @param {(x: number, z: number) => number} options.ground - The terrain's height at a place, in metres.
 * @param {(x: number, z: number) => { r: number, g: number, b: number }} options.soil - The soil's colour at a place, linear.
 * @param {(x: number, z: number) => { r: number, g: number, b: number }} options.verge - The verge's colour at a place, linear.
 * @param {() => import('three').Material} options.material - Makes the earth roads' material, once a laying.
 * @param {boolean} [options.unmirrored=false] - Exclude flat earth road ribbons from planar water reflections.
 * @returns {import('three').Mesh[]} The roads' meshes, in the order of the roads.
 */
export function layRoads({ roads, parent, ground, soil, verge, material, unmirrored = false }) {
  const earth = material(),
    meshes = [];
  for (const r of roads) {
    const { position, normal, color, road, verge: vergeColour, index } = roadRibbon(r, { ground, soil, verge });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    g.setAttribute('color', new THREE.BufferAttribute(color, 4));
    g.setAttribute('road', new THREE.BufferAttribute(road, 4));
    g.setAttribute('verge', new THREE.BufferAttribute(vergeColour, 3));
    g.setIndex(index);
    g.computeBoundingBox();
    const mesh = new THREE.Mesh(g, r.surface ?? earth);
    mesh.receiveShadow = true;
    mesh.renderOrder = 2;
    mesh.matrixAutoUpdate = false;
    if (unmirrored && !r.surface) mesh.layers.set(RENDER_LAYERS.unmirrored);
    parent.add(mesh);
    meshes.push(mesh);
  }
  return meshes;
}
