import * as THREE from 'three';
import { geometryOf } from '../geometry/builder.js';
import { WALL_PERCH_STRIDE } from '../geometry/wall-lizard-perches.js';

const PERIOD = 32,
  REST = 15.1,
  TURN = 0.46,
  DASH = 0.36;
const ease = t => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};

/**
 * Draw a wall colony with one opaque instance batch. Supply worker-built skin parts and packed
 * wallLizardPerches, a near range in metres, and a borrowed white vertex-colour material.
 * update(eye, daylight, seconds) packs only animals in range; the mesh starts hidden.
 */
export function createWallLizards({ parts, perches, range = 24 }, material) {
  const n = perches.length / WALL_PERCH_STRIDE;
  const mesh = new THREE.InstancedMesh(geometryOf(parts), material, n);
  const matrix = new THREE.Matrix4(),
    colour = new THREE.Color();
  const ids = new Int32Array(n).fill(-1),
    lastOffset = new Float64Array(n),
    lastTurn = new Float64Array(n);
  const bounds = new THREE.Box3(),
    at = new THREE.Vector3();
  let reach = 0;
  for (let k = 0; k < perches.length; k += WALL_PERCH_STRIDE) {
    bounds.expandByPoint(at.fromArray(perches, k));
    reach = Math.max(reach, perches[k + 6] + perches[k + 7]);
  }
  // Include the far tip of the longest dart, even when a perch lies just beyond the viewing radius.
  mesh.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
  mesh.boundingSphere.radius += reach;
  bounds.expandByScalar(range + reach);
  // Allocate tint storage before the first shader warm-up, including on a night arrival.
  if (n) {
    mesh.setColorAt(0, colour);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  }
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.name = 'Wall lizards';
  mesh.count = 0;
  mesh.visible = false;
  function update(eye, daylight, seconds) {
    if (!daylight || !bounds.containsPoint(eye)) {
      mesh.visible = false;
      mesh.count = 0;
      return;
    }
    let count = 0,
      moved = false,
      recoloured = false;
    for (let k = 0; k < perches.length; k += WALL_PERCH_STRIDE) {
      const nx = perches[k + 3],
        nz = perches[k + 4],
        bearing = perches[k + 5],
        size = perches[k + 6],
        travel = perches[k + 7];
      let x = perches[k],
        y = perches[k + 1],
        z = perches[k + 2],
        offset = 0,
        turn = 0;
      if (travel) {
        const phase = (seconds + perches[k + 8]) % PERIOD;
        // Two quick runs separated by long rests. Turn in place before each return.
        offset = ease(phase / DASH) - ease((phase - REST - TURN) / DASH);
        turn = ease((phase - REST) / TURN) - ease((phase - (PERIOD - TURN)) / TURN);
        const lateral = Math.sin(bearing) * offset * travel;
        x -= nz * lateral;
        y += Math.cos(bearing) * offset * travel;
        z += nx * lateral;
      }
      if ((eye.x - x) ** 2 + (eye.y - y) ** 2 + (eye.z - z) ** 2 > range * range) continue;
      if (ids[count] !== k || lastOffset[count] !== offset || lastTurn[count] !== turn) {
        const a = bearing + turn * Math.PI,
          s = size * Math.sin(a),
          c = size * Math.cos(a);
        matrix.set(-nz * c, nx * size, -nz * s, x, -s, 0, c, y, nx * c, nz * size, nx * s, z, 0, 0, 0, 1);
        mesh.setMatrixAt(count, matrix);
        if (ids[count] !== k) {
          const tint = perches[k + 9];
          mesh.setColorAt(count, colour.setRGB(0.76 + 0.24 * tint, 0.86 + 0.13 * (1 - tint), 0.76 + 0.12 * tint));
          recoloured = true;
        }
        ids[count] = k;
        lastOffset[count] = offset;
        lastTurn[count] = turn;
        moved = true;
      }
      count++;
    }
    if (moved) mesh.instanceMatrix.needsUpdate = true;
    if (recoloured) mesh.instanceColor.needsUpdate = true;
    mesh.count = count;
    mesh.visible = count > 0;
  }
  return { mesh, update };
}
