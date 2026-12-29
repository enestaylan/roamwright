/**
 * Ribbons of light that run through the air from one place to another: a spell, a beam, a charge.
 *
 * ```js
 * const streams = createEnergyStreamPool({ capacity: 2 });
 * scene.add(streams.group);
 * const beam = streams.acquire();
 * beam.update((along, out) => out.set(8 * along, 1.5 + Math.sin(along * 3), 0), 0, 1, 0.1, 1); // its path, the part of it that shines, its breadth and strength
 * ```
 *
 * @level part
 * @need a beam of magic between two people
 * @module
 */

import * as THREE from 'three';

const vertexShader = /* glsl */ `
  attribute vec3 tangent;
  uniform float radius;
  varying vec2 acrossAlong;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vec3 along = mat3(modelViewMatrix) * tangent;
    vec3 normal = cross(along, -view.xyz);
    float span = length(normal);
    normal = span > 0.00001 ? normal / span : vec3(1.0, 0.0, 0.0);
    acrossAlong = uv;
    float taper = 0.22 + 0.78 * smoothstep(0.0, 0.12, min(uv.y, 1.0 - uv.y));
    view.xyz += normal * (uv.x * radius * taper);
    gl_Position = projectionMatrix * view;
  }`;

const fragmentShader = /* glsl */ `
  uniform vec3 tint;
  uniform float time;
  varying vec2 acrossAlong;
  void main() {
    float s = acrossAlong.y;
    float wave = sin(19.0 * s - 5.0 * time) + 0.5 * sin(37.0 * s + 3.0 * time);
    float d = abs(acrossAlong.x - 0.11 * wave);
    float pixel = max(0.001, fwidth(d));
    float core = 1.0 - smoothstep(0.02, 0.20 + pixel, d);
    float sheath = pow(max(1.0 - abs(acrossAlong.x), 0.0), 1.5);
    float strand = sin(46.0 * s - 9.0 * time + wave + acrossAlong.x * 5.0);
    float flow = 0.55 + 0.20 * strand * (1.0 - smoothstep(0.08, 0.25, fwidth(s) * 8.0));
    gl_FragColor = vec4(tint * (0.48 + 0.63 * core), min(0.94, core * 0.54 + sheath * flow));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/**
 * Preallocate camera-facing energy ribbons. Attach the group before the scene's shader warm-up.
 * acquire() returns a free ribbon, or null at capacity. Set its linear tint with color.setRGB().
 * update(sample, start, end, radius, seconds) samples a world-space path between two fractions.
 * The sampler writes into the supplied Vector3. Keep the group at identity. Release each ribbon
 * when it ends, and dispose the pool when its owning scene is destroyed.
 *
 * @param {object} [options]
 * @param {number} [options.capacity=8] The most ribbons at once.
 * @param {number} [options.segments=32] Pieces along each, at least 2: more for one that winds.
 */
export function createEnergyStreamPool({ capacity = 8, segments = 32 } = {}) {
  if (!Number.isInteger(capacity) || capacity < 1 || !Number.isInteger(segments) || segments < 2)
    throw new RangeError('Energy streams need a positive capacity and at least two segments');
  const group = new THREE.Group();
  const ribbons = [];
  const samplePoint = new THREE.Vector3();
  const uv = [];
  const indices = [];
  for (let i = 0; i <= segments; i++) {
    uv.push(-1, i / segments, 1, i / segments);
    const j = i * 2;
    if (i < segments) indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
  }
  for (let slot = 0; slot < capacity; slot++) {
    const geometry = new THREE.BufferGeometry();
    const position = new THREE.Float32BufferAttribute((segments + 1) * 6, 3).setUsage(THREE.DynamicDrawUsage);
    const tangent = new THREE.Float32BufferAttribute((segments + 1) * 6, 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setIndex(indices);
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setAttribute('position', position);
    geometry.setAttribute('tangent', tangent);
    const color = new THREE.Color();
    const uniforms = { tint: { value: color }, radius: { value: 0 }, time: { value: 0 } };
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.visible = false;
    group.add(mesh);
    const ribbon = {
      color,
      active: false,
      update(sample, start, end, radius, seconds) {
        mesh.visible = ribbon.active && end > start && radius > 0;
        if (!mesh.visible) return;
        uniforms.radius.value = radius;
        uniforms.time.value = seconds;
        for (let i = 0; i <= segments; i++) {
          sample(start + (end - start) * (i / segments), samplePoint);
          position.setXYZ(i * 2, samplePoint.x, samplePoint.y, samplePoint.z);
          position.setXYZ(i * 2 + 1, samplePoint.x, samplePoint.y, samplePoint.z);
        }
        for (let i = 0; i <= segments; i++) {
          const before = Math.max(i - 1, 0) * 2;
          const after = Math.min(i + 1, segments) * 2;
          const x = position.getX(after) - position.getX(before);
          const y = position.getY(after) - position.getY(before);
          const z = position.getZ(after) - position.getZ(before);
          tangent.setXYZ(i * 2, x, y, z);
          tangent.setXYZ(i * 2 + 1, x, y, z);
        }
        position.needsUpdate = tangent.needsUpdate = true;
      },
      release() {
        ribbon.active = mesh.visible = false;
      },
    };
    ribbons.push(ribbon);
  }
  return {
    group,
    acquire() {
      for (let i = 0; i < ribbons.length; i++) {
        if (ribbons[i].active) continue;
        ribbons[i].active = true;
        return ribbons[i];
      }
      return null;
    },
    dispose() {
      group.removeFromParent();
      for (const mesh of group.children) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
