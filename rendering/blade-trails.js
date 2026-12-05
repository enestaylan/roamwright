/**
 * Pooled additive ribbon trails that follow the outer edge of swinging blades and fade out over
 * a brief lifetime without per-frame allocation.
 * @module
 */

import * as THREE from 'three';
import { clamp } from '../math/scalar.js';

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
  const trails = [];
  const [cr, cg, cb] = color;

  function acquire() {
    for (let i = 0; i < trails.length; i++) if (trails[i].life <= 0) return trails[i];
    if (trails.length >= capacity) return null;
    const geometry = new THREE.BufferGeometry(),
      pos = new Float32Array(segments * 6),
      col = new Float32Array(segments * 6),
      idx = [];
    for (let i = 0; i < segments - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geometry.setIndex(idx);
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = renderOrder;
    if (layer != null) mesh.layers.set(layer);
    mesh.visible = false;
    scene?.add(mesh);
    const trail = { mesh, pos, col, N: segments, n: 0, life: 0 };
    trails.push(trail);
    return trail;
  }

  function push(trail, base, tip) {
    const points = trail.pos,
      N = trail.N;
    points.copyWithin(6, 0, (N - 1) * 6);
    points[0] = base.x;
    points[1] = base.y;
    points[2] = base.z;
    points[3] = tip.x;
    points[4] = tip.y;
    points[5] = tip.z;
    if (trail.n === 0) for (let i = 1; i < N; i++) points.copyWithin(i * 6, 0, 6);
    trail.n = Math.min(N, trail.n + 1);
  }

  function paint(trail) {
    const colours = trail.col,
      N = trail.N,
      k = clamp(trail.life / duration, 0, 1);
    for (let i = 0; i < N; i++) {
      const f = 1 - i / (N - 1),
        v = f * f * f * k * glint * (i < trail.n ? 1 : 0);
      colours[i * 6] = 0;
      colours[i * 6 + 1] = 0;
      colours[i * 6 + 2] = 0;
      colours[i * 6 + 3] = cr * v;
      colours[i * 6 + 4] = cg * v;
      colours[i * 6 + 5] = cb * v;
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
      trails[i].mesh.material.dispose();
    }
    trails.length = 0;
  }

  return { acquire, push, update, clear, dispose, trails };
}
