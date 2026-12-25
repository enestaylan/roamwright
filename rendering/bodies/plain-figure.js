/**
 * A figure of one piece for a film's cast, without a joint: a doll, an idol, a thing that acts.
 *
 * ```js
 * import { createPlainFigure } from 'roamwright/rendering/bodies/plain-figure.js';
 *
 * const doll = createPlainFigure(geometry, { material, height: 0.24, kind: 'doll' });
 * ```
 *
 * @level part
 * @need a doll or a thing that is one of the cast
 * @module
 */
import * as THREE from 'three';

/**
 * Makes one.
 *
 * @param {THREE.BufferGeometry} geometry Its shape, its feet at the origin and its face to +z.
 * @param {object} options
 * @param {THREE.Material} options.material What it is drawn with.
 * @param {number} options.height How high its shape stands, metres.
 * @param {string} options.kind What the cast calls it.
 * @param {number} [options.size=1] How large it is against its shape.
 * @returns {{ group: THREE.Group, armL: null, armR: null, height: number, kind: string }} The figure.
 */
export function createPlainFigure(geometry, { material, height, kind, size = 1 }) {
  const group = new THREE.Group(),
    mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  group.add(mesh);
  group.scale.setScalar(size);
  return { group, armL: null, armR: null, height: height * size, kind };
}
