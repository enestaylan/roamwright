/**
 * Where the sun stands in the picture, for what it does to the lens: shafts of light round it, and the dazzle of looking into it.
 *
 * ```js
 * const aimSun = createSunInPicture(camera);
 * const beforePasses = (post, env) => aimSun(post, env); // each frame, given what createPostProcessing and createDayCycle made
 * ```
 *
 * @level part
 * @need shafts of sunlight, and the dazzle of looking into the sun
 * @module
 */
import * as THREE from 'three';
import { sstep } from '../../math/numbers/scalar.js';

const AWAY = 1000; // metres from the eye at which the sun is set to find it on the screen

/**
 * @param {THREE.PerspectiveCamera} camera
 * @returns {(post: object, env: object, isUnderSky?: boolean) => void} Told the passes and the sky's figures once a frame, before the passes are
 *   drawn: it sets the lens, the sun and its shafts in the last pass, and the dazzle in the bloom. `isUnderSky` is false in a closed room.
 */
export function createSunInPicture(camera) {
  const sun = new THREE.Vector3();
  return function aimSun(post, env, isUnderSky = true) {
    const { uniforms } = post.final,
      height = env.sunDir.y,
      halfTan = Math.tan((camera.fov * Math.PI) / 360);
    sun.copy(camera.position).addScaledVector(env.sunDir, AWAY).project(camera);
    const isAhead = sun.z < 1 && isUnderSky;
    uniforms.uSun.value.set(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5);
    uniforms.uAspect.value = camera.aspect;
    uniforms.uTan.value.set(halfTan * camera.aspect, halfTan);
    uniforms.uRayCol.value.copy(env.sunCol);
    uniforms.uRay.value = isAhead
      ? (0.45 + 0.9 * env.dusk) * sstep(-0.04, 0.1, height) * sstep(1.9, 1.1, Math.max(Math.abs(sun.x), Math.abs(sun.y)))
      : 0;
    const straight = isAhead ? sstep(0.95, 0, Math.hypot(sun.x, sun.y)) * sstep(-0.03, 0.08, height) : 0;
    post.bloom?.setDazzle?.(Math.max(env.dazzle, straight * (0.26 + 0.42 * env.low) * (1 - 0.8 * env.wet) * (1 - 0.7 * env.dust)));
  };
}
