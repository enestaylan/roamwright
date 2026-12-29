/**
 * Stones and driftwood along a stream's edge.
 *
 * ```js
 * const level = Float32Array.from({ length: 40 }, (_, i) => 30 - i * 0.6);
 * const river = { fine: Array.from({ length: 40 }, (_, i) => [0, i * 3]), bed: level.map(y => y - 0.4), level, w: 6 };
 * const plans = planStreamBanks({ rivers: [river], waterLevel: 0, ground: (x, z) => 28 - z * 0.2 + Math.abs(x) * 0.25, random: mulberry32(3) });
 * meshStreamBanks({ plans, stone: { geometry: new THREE.DodecahedronGeometry(1), material }, log: { geometry: new THREE.CylinderGeometry(1, 1, 1, 7), material }, parent: scene });
 * ```
 *
 * @level place
 * @need boulders and driftwood along a stream
 * @module
 */

import * as THREE from 'three';
import { lerp } from '../../math/numbers/scalar.js';
import { geometryView } from '../../geometry/meshes/geometry-view.js';
import { TRS } from '../../geometry/builder/primitives.js';
import { STREAM_BANKS } from '../../geometry/land/stream-banks.js';

/**
 * The tints of a stream bank's stones and driftwood, in linear light: stone at the waterline, stone above it, and bleached wood.
 */
export const STREAM_BANK_COLOURS = Object.freeze({ wet: [0.2, 0.2, 0.19], dry: [0.38, 0.36, 0.32], driftwood: [0.42, 0.4, 0.36] });

/**
 * Put a stream's banks in the world from `planStreamBanks`'s plan: one mesh of stones and one of driftwood to each river
 * that has them, each stone a copy of one rock stretched along its bed and tinted from dry to wet, each trunk a copy of one
 * cylinder lying along its bar.
 *
 * @param {object} options
 * @param {{ stones: number[], logs: number[] }[]} options.plans - `planStreamBanks`'s, a river to an entry.
 * @param {{ geometry: import('three').BufferGeometry, material: import('three').Material }} options.stone - The rock a stone is a
 *   copy of, and what draws it with room for each copy's own colour.
 * @param {{ geometry: import('three').BufferGeometry, material: import('three').Material }} options.log - The cylinder a trunk is
 *   a copy of, and what draws it.
 * @param {import('three').Object3D} options.parent - What the meshes join.
 * @param {{ wet: number[], dry: number[], driftwood: number[] }} [options.colours=STREAM_BANK_COLOURS] - The tints, linear.
 * @param {number} [options.long=STREAM_BANKS.long] - How many times as long as it is across a stone stands.
 * @param {boolean} [options.shadows=true] - Whether they throw shadows: another draw of them all into each map of shadows.
 * @param {number} [options.layer=0] - The layer they are on: one a mirror leaves out spares it them.
 */
export function meshStreamBanks({
  plans,
  stone,
  log,
  parent,
  colours = STREAM_BANK_COLOURS,
  long = STREAM_BANKS.long,
  shadows = true,
  layer = 0,
}) {
  const colour = new THREE.Color(), // scratch value of this call
    { wet, dry, driftwood } = colours;
  for (const { stones, logs } of plans) {
    const count = stones.length / 9;
    if (!count) continue;
    const mesh = new THREE.InstancedMesh(geometryView(stone.geometry), stone.material, count);
    for (let i = 0; i < count; i++) {
      const at = i * 9,
        x = stones[at],
        y = stones[at + 1],
        z = stones[at + 2],
        size = stones[at + 3],
        turn = stones[at + 4],
        tilt = stones[at + 5],
        wetness = stones[at + 6],
        shade = stones[at + 7],
        tall = stones[at + 8];
      mesh.setMatrixAt(i, TRS(x, y, z, size * long, size * tall, size, turn, tilt, tilt * 0.6));
      mesh.setColorAt(
        i,
        colour.setRGB(lerp(dry[0], wet[0], wetness) * shade, lerp(dry[1], wet[1], wetness) * shade, lerp(dry[2], wet[2], wetness) * shade),
      );
    }
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    mesh.layers.set(layer);
    mesh.matrixAutoUpdate = false;
    mesh.computeBoundingSphere();
    if (mesh.geometry.boundingBox || mesh.geometry.attributes?.position?.array) mesh.computeBoundingBox();
    parent.add(mesh);
    const drift = logs.length / 7;
    if (!drift) continue;
    // driftwood: a bleached trunk lying along the bar, its root end towards the current
    const wood = new THREE.InstancedMesh(geometryView(log.geometry), log.material, drift);
    for (let i = 0; i < drift; i++) {
      const at = i * 7,
        x = logs[at],
        y = logs[at + 1],
        z = logs[at + 2],
        length = logs[at + 3],
        turn = logs[at + 4],
        thick = logs[at + 5],
        shade = logs[at + 6];
      wood.setMatrixAt(i, TRS(x, y, z, thick, length, thick, turn, Math.PI / 2 + 0.06, 0));
      wood.setColorAt(i, colour.setRGB(driftwood[0], driftwood[1], driftwood[2]).multiplyScalar(shade));
    }
    wood.castShadow = shadows;
    wood.receiveShadow = true;
    wood.layers.set(layer);
    wood.matrixAutoUpdate = false;
    wood.computeBoundingSphere();
    if (wood.geometry.boundingBox || wood.geometry.attributes?.position?.array) wood.computeBoundingBox();
    parent.add(wood);
  }
}
