/**
 * Suns and worlds in a day's sky (`createSkyBodies`): the discs of a star sphere's bodies (`packSkyBodies`) drawn alone over
 * whatever sky is already there, so a world can have two suns at noon, or moons by day, without giving up its own sky's light
 * and haze. A sun adds its burning disc and halo to the sky behind it; a world covers it, lit on its side towards the first sun.
 * Drawn at the far plane after the sky, so anything nearer hides them.
 *
 * ```js
 * const sky = createSkyBodies({ parent: scene, bodies: [{ direction: [0, 1, 0], size: 0.05, color: [1, 1, 1.4], glow: 1 }, { direction: [1, 0.2, 0], size: 0.08, color: [0.6, 0.3, 0.5] }] });
 * ```
 *
 * @level part
 * @need two suns, a ringed planet or a huge moon in the sky by day
 * @module
 */

import * as THREE from 'three';
import { MOST_SKY_BODIES, packSkyBodies, skyVectors } from './star-sphere.js';

const vertexShader = /* glsl */ `
varying vec3 vDirection;
void main() {
  vDirection = position;
  // a direction, not a place: turned with the view alone and laid on the far plane, as the sky is
  vec4 seen = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = seen.xyww;
}`;

const fragmentShader = /* glsl */ `
#define MOST_BODIES ${MOST_SKY_BODIES}
uniform vec3 uSun;
uniform float uVeil, uHalo;
uniform int uCount;
uniform vec4 uWhere[MOST_BODIES], uLooks[MOST_BODIES];
varying vec3 vDirection;
void main() {
  vec3 direction = normalize(vDirection), light = vec3(0.0);
  float cover = 0.0;
  for (int i = 0; i < MOST_BODIES; i++) {
    if (i >= uCount) break;
    vec3 toward = uWhere[i].xyz;
    float facing = dot(direction, toward), rim = uWhere[i].w, glow = uLooks[i].w;
    float across = clamp((1.0 - facing) / max(1.0 - rim, 1e-6), 0.0, 64.0); // 0 at its middle, 1 at its edge
    float disc = smoothstep(1.0, 0.92, across);
    if (glow > 0.5) {
      // a sun: its disc, and a halo falling away over the sky round it
      light += uLooks[i].rgb * (disc * 3.0 + exp(-sqrt(across) * 2.2) * uHalo * glow) * (1.0 - cover);
    } else {
      vec3 side = normalize(direction - toward * facing + 1e-6);
      float day = smoothstep(-0.35, 0.45, dot(side, normalize(uSun - toward * dot(uSun, toward) + 1e-6)) * sqrt(min(across, 1.0)));
      float limb = sqrt(max(0.0, 1.0 - across * across));
      vec3 lit = uLooks[i].rgb * (0.08 + 0.92 * day) * (0.5 + 0.5 * limb);
      light = mix(light, lit, disc);
      cover = max(cover, disc * mix(0.55, 1.0, day)); // a world's night side lets a little of the day's sky through
    }
  }
  // premultiplied: a sun adds its light, a world covers the sky by its share
  gl_FragColor = vec4(light * uVeil, cover * uVeil);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * Creates suns and worlds over a day's sky. Add its `mesh` to the scene; it needs no update unless the bodies move
 * (`setBodies`) or a cloud deck hides them (`setVeil`).
 *
 * @param {object} [options]
 * @param {import('./star-sphere.js').SkyBody[]} [options.bodies=[]] - Suns and worlds, at most {@link rendering/sky/star-sphere!MOST_SKY_BODIES | MOST_SKY_BODIES}.
 * @param {number} [options.halo=0.6] - How much light a sun's halo spreads over the sky round it.
 * @param {THREE.Object3D | null} [options.parent=null] - Where to add the mesh.
 * @returns {{ mesh: THREE.Mesh, material: THREE.ShaderMaterial, setBodies: (bodies: object[]) => void,
 *   setVeil: (shown: number) => void, dispose: () => void }}
 */
export function createSkyBodies({ bodies = [], halo = 0.6, parent = null } = {}) {
  const packed = packSkyBodies(bodies);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uSun: { value: new THREE.Vector3().fromArray(packed.sun) },
      uVeil: { value: 1 },
      uHalo: { value: halo },
      uCount: { value: packed.count },
      uWhere: { value: skyVectors(packed.where) },
      uLooks: { value: skyVectors(packed.looks) },
    },
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    fog: false,
  });
  const geometry = new THREE.SphereGeometry(1, 48, 24),
    mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; // a direction round the viewer, wherever its own origin lies
  mesh.castShadow = mesh.receiveShadow = false;
  if (parent) parent.add(mesh);
  const where = new Float32Array(MOST_SKY_BODIES * 4),
    looks = new Float32Array(MOST_SKY_BODIES * 4);
  return {
    mesh,
    material,
    setBodies(next) {
      const { count, sun } = packSkyBodies(next, where, looks),
        u = material.uniforms;
      u.uCount.value = count;
      u.uSun.value.fromArray(sun);
      for (let i = 0; i < MOST_SKY_BODIES; i++) {
        u.uWhere.value[i].fromArray(where, i * 4);
        u.uLooks.value[i].fromArray(looks, i * 4);
      }
    },
    setVeil: shown => (material.uniforms.uVeil.value = shown),
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
