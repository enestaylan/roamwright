/**
 * The map a water's material reads its bed from, out of the depth channel of a sheet (`raisedWaterDepth`, or a baked land's own), and where that map
 * lies: for a sea before a coast of its own, a flood, a lake raised by a dam.
 *
 * ```js
 * import { raisedWaterDepth } from 'roamwright/geometry/land/land-sheet.js';
 * import { waterDepthMap } from 'roamwright/rendering/water/depth-map.js';
 *
 * const grid = { x0: -60, z0: 0, cols: 61, rows: 41, step: 2 };
 * const bytes = raisedWaterDepth({ ...grid, level: 0.5, ground: (x, z) => 2 - z / 10, sea: true });
 * const { depth, rect } = waterDepthMap(bytes, grid); // the uniforms uDepth and uDepthR of a water's material
 * ```
 *
 * @level part
 * @need the depth of a sea or a flood before a coast of my own, for the water's material
 * @module
 */
import * as THREE from 'three';
import { onCardOnly } from '../gpu/textures.js';

/**
 * Makes the map. Its points are the middles of its texels.
 *
 * @param {Uint8Array} bytes The channel, four bytes a point, row by row.
 * @param {{ x0: number, z0: number, cols: number, rows: number, step: number }} grid Where its first point lies, how many it has and how far they
 *   are apart, metres.
 * @returns {{ depth: THREE.DataTexture, rect: THREE.Vector4, corner: { x: number, z: number } }} The texture, the offset and scale that take a
 *   place of the world into it, and the corner its first texel begins at.
 */
export function waterDepthMap(bytes, { x0, z0, cols, rows, step }) {
  const depth = onCardOnly(new THREE.DataTexture(bytes, cols, rows)),
    corner = { x: x0 - step / 2, z: z0 - step / 2 },
    [wide, deep] = [cols * step, rows * step];
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  depth.needsUpdate = true;
  return { depth, rect: new THREE.Vector4(-corner.x / wide, -corner.z / deep, 1 / wide, 1 / deep), corner };
}
