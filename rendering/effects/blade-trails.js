/**
 * Pooled additive ribbon trails that follow the outer edge of swinging blades and fade out over
 * a brief lifetime without per-frame allocation.
 *
 * ```js
 * const trails = createBladeTrailPool({ scene, duration: 0.22 });
 * const trail = trails.acquire(); // when a stroke begins
 * trails.push(trail, new THREE.Vector3(0, 1.2, 0.3), new THREE.Vector3(0.2, 1.9, 0.9)); // each frame of it: the hilt and the point
 * trails.update(dt);
 * ```
 *
 * @level part
 * @need a streak of light behind a sword as it is swung
 * @module
 */

import * as THREE from 'three';
import { clamp } from '../../math/numbers/scalar.js';

/**
 * Creates a bounded pool of additive weapon-swing ribbon trails attached to `scene`.
 * @param {object} options
 * @param {THREE.Object3D} options.scene Parent scene or group receiving trail meshes.
 * @param {number} [options.capacity] Maximum simultaneous trails (default `6`).
 * @param {number} [options.segments] Number of cross-section rings per trail (default `12`).
 * @param {number} [options.duration] Trail fade lifetime in seconds (default `0.22`).
 * @param {number} [options.glint] Leading-edge additive brightness (default `0.3`).
 * @param {number} [options.layer] Render layer assigned to trail meshes (default `1`).
 * @param {number} [options.renderOrder] Transparent draw order (default `13`).
 * @param {[number, number, number]} [options.color] RGB tint of the outer blade edge (default `[0.85, 0.92, 1.0]`).
 * @returns {{ acquire: () => object | null, push: (trail: object, base: THREE.Vector3, tip: THREE.Vector3) => void, update: (dt: number) => void, clear: () => void, dispose: () => void, trails: object[] }}
 */
export function createBladeTrailPool({
  scene,
  capacity = 6,
  segments = 12,
  duration = 0.22,
  glint = 0.3,
  layer = 1,
  renderOrder = 13,
  color = [0.85, 0.92, 1.0],
} = {}) {
  const [red, green, blue] = color;
  // Every trail is made with the pool and shares one material, so a world's shader warm-up finds them in the scene and compiles
  // and pipelines their program behind its loading screen. Made on the first swing instead, the program was linked inside that
  // frame (about 50 ms on a desk, more on a phone) and its pipeline built in the frames after.
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const corners = [];
  for (let i = 0; i < segments - 1; i++) corners.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const index = new THREE.Uint16BufferAttribute(corners, 1); // the same ribbon for every trail: one index buffer
  const trails = [];
  for (let k = 0; k < capacity; k++) {
    const geometry = new THREE.BufferGeometry(),
      pos = new Float32Array(segments * 6),
      col = new Float32Array(segments * 6);
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = renderOrder;
    if (layer != null) mesh.layers.set(layer);
    mesh.visible = false;
    // hidden until a blade swings, yet drawn once into a pixel by a pipeline warm-up (rendering/loading/warm-pipelines.js)
    mesh.userData.warmWhenEmpty = true;
    scene?.add(mesh);
    trails.push({ mesh, pos, col, N: segments, n: 0, life: 0 });
  }

  /** A trail not now fading, or null when every one is. */
  function acquire() {
    for (let i = 0; i < trails.length; i++) if (trails[i].life <= 0) return trails[i];
    return null;
  }

  function push(trail, base, tip) {
    const points = trail.pos,
      most = trail.N;
    points.copyWithin(6, 0, (most - 1) * 6);
    points[0] = base.x;
    points[1] = base.y;
    points[2] = base.z;
    points[3] = tip.x;
    points[4] = tip.y;
    points[5] = tip.z;
    if (trail.n === 0) for (let i = 1; i < most; i++) points.copyWithin(i * 6, 0, 6);
    trail.n = Math.min(most, trail.n + 1);
  }

  function paint(trail) {
    const colours = trail.col,
      most = trail.N,
      k = clamp(trail.life / duration, 0, 1);
    for (let i = 0; i < most; i++) {
      const f = 1 - i / (most - 1),
        v = f * f * f * k * glint * (i < trail.n ? 1 : 0);
      colours[i * 6] = 0;
      colours[i * 6 + 1] = 0;
      colours[i * 6 + 2] = 0;
      colours[i * 6 + 3] = red * v;
      colours[i * 6 + 4] = green * v;
      colours[i * 6 + 5] = blue * v;
    }
    trail.mesh.geometry.attributes.position.needsUpdate = true;
    trail.mesh.geometry.attributes.color.needsUpdate = true;
  }

  function update(dt) {
    for (let i = 0; i < trails.length; i++) {
      const trail = trails[i];
      if (trail.life > 0) {
        trail.life -= dt;
        if (trail.life <= 0) trail.mesh.visible = false;
        else paint(trail);
      }
    }
  }

  function clear() {
    for (let i = 0; i < trails.length; i++) {
      trails[i].life = 0;
      trails[i].mesh.visible = false;
    }
  }

  function dispose() {
    for (let i = 0; i < trails.length; i++) {
      trails[i].mesh.removeFromParent();
      trails[i].mesh.geometry.dispose();
    }
    material.dispose();
    trails.length = 0;
  }

  return { acquire, push, update, clear, dispose, trails };
}
