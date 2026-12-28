/**
 * Beds of embers in one mesh: a flat patch of glowing coals between the walls of each of many burnt houses, or on a forge's or a pyre's floor.
 *
 * ```js
 * import { createParticleSystem } from 'roamwright/rendering/effects/particles.js';
 * import { emberBeds } from 'roamwright/rendering/effects/ember-beds.js';
 *
 * const particles = createParticleSystem({ scene, pointScale: { value: 1 }, sceneDepth, elapsed: () => seconds }),
 *   bed = { corners: [[0, 0], [4, 0], [4, 3], [0, 3]], y: 0.35, phase: 0.2, heat: 1 }; // one bed: four corners in turn
 * scene.add(emberBeds([bed], particles.emberMaterial(0.07)));
 * ```
 *
 * @level part
 * @need the glow of embers in the ruins of burnt houses
 * @module
 */
import { BufferGeometry, Float32BufferAttribute, Mesh } from 'three';

/**
 * Makes the mesh.
 *
 * @param {object[]} beds `{ corners: [[x, z], ...4], y, phase, heat }`: four corners in turn, metres; `phase`, 0 to 1, its flicker's own; `heat`, 0 to 1.
 * @param {import('three').Material} material `emberMaterial`'s own.
 * @param {[number, number]} [origin=[0, 0]] Where the beds' ground lies in the world, `[originX, originZ]`.
 * @returns {import('three').Mesh}
 */
export function emberBeds(beds, material, [originX, originZ] = [0, 0]) {
  const at = [],
    glow = [];
  for (const { corners, y, phase, heat } of beds)
    for (const corner of [0, 2, 1, 0, 3, 2]) {
      at.push(originX + corners[corner][0], y, originZ + corners[corner][1]);
      glow.push(phase, heat, 0);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(at, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(glow, 3));
  return new Mesh(geometry, material);
}
