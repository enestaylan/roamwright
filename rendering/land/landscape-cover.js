/**
 * Low growth over a whole landscape in one draw, for a land seen from the air or as a model.
 *
 * ```js
 * const hills = new THREE.PlaneGeometry(200, 200, 8, 8).rotateX(-Math.PI / 2);
 * const bushes = landscapeCover(hills, new THREE.SphereGeometry(), material, { centerX: 0, centerZ: 0, count: 40, radius: 2 });
 * ```
 *
 * @level place
 * @need low bushes over a whole landscape seen from the air
 * @module
 */

import * as THREE from 'three';
import { geometryView } from '../../geometry/meshes/geometry-view.js';
import { TRS } from '../../geometry/builder/primitives.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { createNoise } from '../../math/numbers/noise.js';

/**
 * Scatter clumps on the actual triangles of a graded landscape in one draw. Uniform triangle
 * selection naturally tapers the density with the grid, and barycentric placement seats the
 * base even on steep faces where the continuous sampler differs from the tessellated mesh.
 * @param {THREE.BufferGeometry} surface Indexed ground before upload.
 * @param {THREE.BufferGeometry} shape Unit shape centred on its origin.
 * @param {THREE.Material} material Shared instance material.
 * @param {object} options Placement settings.
 * @param {number} options.centerX Centre of the inner ground.
 * @param {number} options.centerZ Centre of the inner ground.
 * @param {number} [options.seed] Cluster seed.
 * @param {number} [options.count] Instance budget.
 * @param {number} [options.radius] Largest horizontal radius in metres.
 * @param {number} [options.aspect] Vertical to horizontal scale.
 * @param {number} [options.bearing] Mean alignment in radians.
 * @param {number} [options.clearance] Minimum distance to the centre in metres.
 * @param {number} [options.reach] Maximum distance in metres.
 * @param {number} [options.color] Packed sRGB colour.
 * @param {(dx:number, dz:number, height:number)=>number} [options.cover] Optional local land mask; triangles below 0.45 are skipped.
 * @returns {THREE.InstancedMesh|null} Static cover, or null for an empty area.
 */
export function landscapeCover(
  surface,
  shape,
  material,
  { centerX, centerZ, seed = 15, count = 400, radius = 4, aspect = 0.7, bearing = 0, clearance = 0, reach = 780, color = 0x777567, cover },
) {
  const rng = mulberry32(seed),
    { vnoise } = createNoise(seed);
  const position = surface.attributes.position.array,
    idx = surface.index.array;
  const selected = new Uint32Array(count);
  let n = 0;
  for (let i = 0; i < count * 16 && n < count; i++) {
    const face = 3 * Math.floor(rng() * (idx.length / 3));
    const a = 3 * idx[face],
      dx = position[a] - centerX,
      dz = position[a + 2] - centerZ;
    const d = dx * dx + dz * dz;
    if (d < clearance * clearance || d > reach * reach || vnoise(dx / 53, dz / 49, 91) < 0.58) continue;
    if (cover && cover(dx, dz, position[a + 1]) < 0.45) continue;
    selected[n++] = face;
  }
  if (!n) return null;
  const mesh = new THREE.InstancedMesh(geometryView(shape), material, n);
  const tint = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const face = selected[i],
      a = 3 * idx[face],
      b = 3 * idx[face + 1],
      c = 3 * idx[face + 2];
    const u = Math.sqrt(rng()),
      v = u * rng(),
      w = u - v;
    const x = (1 - u) * position[a] + v * position[b] + w * position[c],
      y = (1 - u) * position[a + 1] + v * position[b + 1] + w * position[c + 1],
      z = (1 - u) * position[a + 2] + v * position[b + 2] + w * position[c + 2];
    const ownRadius = radius * (0.24 + 0.76 * rng() ** 2),
      ownHeight = ownRadius * aspect * (0.77 + 0.46 * rng());
    mesh.setMatrixAt(
      i,
      TRS(
        x,
        y - ownHeight * 0.2,
        z,
        ownRadius,
        ownHeight,
        ownRadius * (0.38 + rng() * 0.46),
        bearing + rng() - 0.5,
        0.34 * (rng() - 0.5),
        0.32 * (rng() - 0.5),
      ),
    );
    mesh.setColorAt(i, tint.setHex(color).multiplyScalar(0.67 + 0.55 * rng()));
  }
  mesh.matrixAutoUpdate = false;
  mesh.computeBoundingSphere();
  return mesh;
}
