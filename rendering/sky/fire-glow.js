/**
 * The glow of a great fire under the horizon: a light from its side of the sky that wavers as a fire does, and the red of it on the sky.
 *
 * @level part
 * @module
 */

import * as THREE from 'three';

/**
 * The light of whatever fire burns past the horizon. It stays in the scene at no strength while there is none, so a glow that comes or goes
 * compiles no shader anew.
 *
 * @param {THREE.Scene} scene The scene it lights.
 * @returns {{ light: THREE.DirectionalLight, burn: (fire: { dir: number[], c: number[], i: number, sky?: number } | null | undefined,
 *   elapsed: number, eye: THREE.Vector3, sky: Object<string, THREE.IUniform> | null) => void }} The light, and what sets it for a frame: the
 *   fire's direction, its colour, how strong it is and its share on the sky (0.5 unless told); the seconds gone by; where the eye is; and the
 *   sky's uniforms, if there is a sky.
 */
export function createFireGlow(scene) {
  const light = new THREE.DirectionalLight(0xff7a30, 0);
  scene.add(light);
  scene.add(light.target);
  const direction = new THREE.Vector3();

  function burn(fire, elapsed, eye, sky) {
    light.intensity = fire ? fire.i * (0.88 + 0.12 * Math.sin(elapsed * 7.3) * Math.sin(elapsed * 2.9)) : 0;
    if (fire) {
      direction.set(fire.dir[0], fire.dir[1], fire.dir[2]).normalize();
      light.color.setRGB(fire.c[0], fire.c[1], fire.c[2]);
      light.target.position.copy(eye);
      light.position.copy(eye).addScaledVector(direction, 100);
      if (sky) {
        sky.uGlowDir.value.copy(direction);
        sky.uGlow.value.setRGB(fire.c[0], fire.c[1], fire.c[2]).multiplyScalar(fire.sky ?? 0.5);
      }
    } else if (sky) {
      sky.uGlow.value.setRGB(0, 0, 0);
    }
  }

  return { light, burn };
}
