/**
 * Small lizards that bask on sunny walls and dash off a little way, all drawn at once. They are there by day and near the visitor
 * only, on the perches found by `geometry/animals/wall-lizard-perches.js`.
 *
 * ```js
 * const lizards = createWallLizards(
 *   { bodies: { near: lizardBody() }, perches: new Float32Array([0, 1, 0, 1, 0, 0, 0.18, 0.4, 0, 0]) }, // a place on the wall, the way out of it, a length, a dash
 *   () => new THREE.MeshStandardMaterial(),
 * );
 * scene.add(lizards.mesh);
 * lizards.update(eye, 1, seconds);
 * ```
 *
 * @level place
 * @need lizards on a sunny wall that dart away
 * @module
 */

import * as THREE from 'three';
import { LIZARD_GAIT } from '../../geometry/animals/lizard-body.js';
import { WALL_PERCH_STRIDE } from '../../geometry/animals/wall-lizard-perches.js';
import { createWalkerCrowd } from './walker-crowd.js';

const PERIOD = 32,
  REST = 15.1,
  TURN = 0.46,
  DASH = 0.36;
const ease = t => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};
const _m = new THREE.Matrix4(),
  _eye = new THREE.Vector3();

/**
 * Lizards basking on walls. Each lies flat to the stone; some dash a little way, wait, turn about and dash back, their legs trotting
 * and their bodies winding as they go.
 * @param {object} options
 * @param {{ near: object, far: object }} options.bodies Its two skins (geometry/animals/lizard-body.js).
 * @param {Float32Array} options.perches Rows of `wallLizardPerches`.
 * @param {number} [options.range] Metres from the eye within which they are drawn, and `within` those within which they have their full skin.
 * @param {(motion: object) => THREE.Material} material
 * @returns {{ mesh: THREE.Group, update: (eye: { x: number, y: number, z: number }, daylight: boolean, seconds: number) => void }}
 */
export function createWallLizards({ bodies, perches, range = 24, within = 5 }, material) {
  const n = perches.length / WALL_PERCH_STRIDE,
    eye = new THREE.Vector3(),
    walkers = createWalkerCrowd({ bodies, gait: LIZARD_GAIT, material, count: n, eye, within, name: 'Wall lizards' }),
    { mesh } = walkers,
    bounds = new THREE.Box3(),
    tints = [];
  let reach = 0;
  for (let k = 0; k < perches.length; k += WALL_PERCH_STRIDE) {
    bounds.expandByPoint(_eye.fromArray(perches, k));
    reach = Math.max(reach, perches[k + 6] + perches[k + 7]);
    const tint = perches[k + 9];
    tints.push([0.76 + 0.24 * tint, 0.86 + 0.13 * (1 - tint), 0.76 + 0.12 * tint]);
  }
  bounds.expandByScalar(range + reach);
  mesh.visible = false;

  function update(from, daylight, seconds) {
    eye.copy(from);
    mesh.updateWorldMatrix(true, false);
    mesh.worldToLocal(_eye.copy(from));
    mesh.visible = !!daylight && bounds.containsPoint(_eye);
    if (!mesh.visible) return;
    const { x: ex, y: ey, z: ez } = _eye;
    walkers.begin(seconds);
    for (let i = 0, k = 0; i < n; i++, k += WALL_PERCH_STRIDE) {
      const nx = perches[k + 3],
        nz = perches[k + 4],
        bearing = perches[k + 5],
        size = perches[k + 6],
        travel = perches[k + 7];
      let x = perches[k],
        y = perches[k + 1],
        z = perches[k + 2],
        turn = 0;
      if (travel) {
        const phase = (seconds + perches[k + 8]) % PERIOD,
          // two quick runs with long rests between; it turns where it stands before each
          offset = ease(phase / DASH) - ease((phase - REST - TURN) / DASH),
          lateral = Math.sin(bearing) * offset * travel;
        turn = ease((phase - REST) / TURN) - ease((phase - (PERIOD - TURN)) / TURN);
        x -= nz * lateral;
        y += Math.cos(bearing) * offset * travel;
        z += nx * lateral;
      }
      if ((ex - x) ** 2 + (ey - y) ** 2 + (ez - z) ** 2 > range * range) continue;
      const a = bearing + turn * Math.PI,
        s = size * Math.sin(a),
        c = size * Math.cos(a);
      _m.set(-nz * c, nx * size, -nz * s, x, -s, 0, c, y, nx * c, nz * size, nx * s, z, 0, 0, 0, 1);
      walkers.put(i, _m, size, tints[i]);
    }
    walkers.end();
  }
  return { mesh, update, dispose: walkers.dispose };
}
