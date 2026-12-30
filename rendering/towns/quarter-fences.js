/**
 * The fixed metalwork of a neighbourhood. Posts cast shadows and the open weaves let light through.
 *
 * ```js
 * import { MeshStandardMaterial } from 'three';
 * import { buildQuarterGrounds } from 'roamwright/geometry/towns/mapped-quarter-jobs.js';
 * import { quarterFenceMeshes } from 'roamwright/rendering/towns/quarter-fences.js';
 * const { meshes } = buildQuarterGrounds({ wire: [{ line: [[0,0],[10,0]] }] });
 * const fences = quarterFenceMeshes(meshes, new MeshStandardMaterial());
 * ```
 *
 * @level place
 * @need draw the posts, chain link and court nets of a quarter together
 * @module
 */
import { NET_WEAVE } from '../../geometry/towns/play-court.js';
import { cityMesh } from './city-mesh.js';
import { createWireMesh } from './wire-mesh.js';

/**
 * @param {{posts:object,panels:object[],nets:object[]}} meshes The meshes of `buildQuarterGrounds`.
 * @param {import('three').Material} material Material for the posts and their fittings.
 * @param {object} [options]
 * @param {object} [options.wire] Fence options for `createWireMesh`, including the lamp uniforms.
 * @param {object} [options.net] Weave for the court nets, by default `NET_WEAVE`.
 * @returns {import('three').Mesh[]} The nonempty groups in drawing order.
 */
export function quarterFenceMeshes({ posts, panels, nets }, material, { wire, net = NET_WEAVE } = {}) {
  const meshes = [];
  if (posts.faces) meshes.push(cityMesh(posts, material));
  if (panels.length) meshes.push(createWireMesh(panels, wire));
  if (nets.length) meshes.push(createWireMesh(nets, net));
  return meshes;
}
