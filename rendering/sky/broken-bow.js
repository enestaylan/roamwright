/**
 * A rainbow in pieces: shards of coloured light in an arch across the sky, each faded at its edges and standing at a depth of its own, so
 * that they part from each other as one walks by. It sways and breathes, slowly. One draw, no texture.
 *
 * ```js
 * import { createBrokenBow } from 'roamwright/rendering/sky/broken-bow.js';
 *
 * const bow = createBrokenBow({ radius: 29, wide: 6 });
 * bow.mesh.position.set(0, 0, -71); // it faces +z, the middle of its arch at its foot
 * bow.update(12.5); // each frame, with the clock's seconds
 * ```
 *
 * @level part
 * @need a broken rainbow, a shimmering sky, light in shards over a gate
 * @module
 */

import * as THREE from 'three';
import { createNoise } from '../../math/numbers/noise.js';
import { sstep } from '../../math/numbers/scalar.js';

/**
 * Makes one.
 *
 * @param {object} [options]
 * @param {number} [options.radius=29] From the middle of the arch to the middle of its band, metres.
 * @param {number} [options.wide=6] How broad the band is, metres.
 * @param {number} [options.arc=2.6] How much of a circle it spans, radians.
 * @param {number} [options.leans=0.1] How far its top is turned aside, radians.
 * @param {number} [options.deep=3] How far its shards stand before and behind each other, metres.
 * @param {number} [options.shards=22] How finely it is broken along its length, and `ragged`, how far out of the arch they stray, metres.
 * @param {number} [options.ragged=1.4]
 * @param {number} [options.opacity=0.75] Where a shard is thickest.
 * @param {number} [options.sway=0.08] How far it turns to and fro, radians.
 * @param {number} [options.seed=914]
 * @param {Function} [options.fbm] A world's own noise (`createNoise`), `(x, y, octaves, seed) => 0..1`.
 * @param {THREE.Object3D} [options.parent]
 * @returns {{ mesh: THREE.Mesh, update: (seconds: number) => void, dispose: () => void }}
 */
export function createBrokenBow({
  radius = 29,
  wide = 6,
  arc = 2.6,
  leans = 0.1,
  deep = 3,
  shards = 22,
  ragged = 1.4,
  opacity = 0.75,
  sway = 0.08,
  seed = 914,
  fbm = createNoise(seed).fbm,
  parent,
} = {}) {
  const sheet = new THREE.PlaneGeometry(1, 1, 96, 16),
    at = sheet.attributes.position,
    colors = new Float32Array(4 * at.count);
  for (let i = 0; i < at.count; i++) {
    const u = at.getX(i),
      v = at.getY(i),
      turn = u * arc + leans,
      shard = fbm(u * shards + v * 1.4, v * 1.7, 3, seed),
      out = radius + v * wide + 1.5 * Math.sin(5 * turn) + ragged * shard,
      hue = 4.8 * v + 0.48 * Math.sin(7 * turn) + shard * 0.7;
    at.setXYZ(i, out * Math.sin(turn), out * Math.cos(turn) - 3, deep * Math.sin(6 * turn) + v * 4);
    for (let c = 0; c < 3; c++) colors[i * 4 + c] = 0.6 + 0.56 * Math.cos(hue + (c - 1) * 2.1);
    colors[i * 4 + 3] = sstep(0.39, 0.65, shard) * sstep(0.5, 0.22, Math.abs(v)) * sstep(0.49, 0.32, Math.abs(u)) * opacity;
  }
  sheet.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    mesh = new THREE.Mesh(sheet, material);
  mesh.name = 'A broken rainbow';
  if (parent) parent.add(mesh);
  return {
    mesh,
    update(seconds) {
      mesh.rotation.z = sway * Math.sin(seconds * 0.17);
      material.opacity = 0.86 + 0.14 * Math.sin(seconds * 0.74);
    },
    dispose() {
      sheet.dispose();
      material.dispose();
    },
  };
}
