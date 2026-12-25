/**
 * What a crowd's people are drawn with from so far off that neither the weave of their clothes nor a gloss on them can be told: the plain
 * light of day on the colours of their clothes, which costs a part of what cloth and skin do. They cast and take shadows and stand in the
 * fog as the near ones do, and darken in the rain with them.
 *
 * ```js
 * import { createFarCrowdMaterial } from 'roamwright/rendering/people/crowd-far-material.js';
 *
 * const damp = { value: 0 }; // 0 dry to 1 soaked, the world's own weather
 * const createFarMaterial = () => createFarCrowdMaterial({ damp }); // for `createCrowdSystem`
 * createFarMaterial().isMeshLambertMaterial; // true
 * ```
 *
 * @level matter
 * @need a cheap material for the people of a crowd who are far off
 * @module
 */
import * as THREE from 'three';

/**
 * Makes the material, for `createFarMaterial` of `createCrowdSystem` and `createCrowdBatches`.
 *
 * @param {object} [options]
 * @param {{ value: number } | null} [options.damp=null] The uniform that tells how wet the world is, 0 to 1. Without it nobody gets wet.
 * @param {number} [options.darkens=0.22] The share of their light wet clothes lose, where it is 1.
 * @returns {THREE.MeshLambertMaterial}
 */
export function createFarCrowdMaterial({ damp = null, darkens = 0.22 } = {}) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  if (!damp) return material;
  const share = darkens.toFixed(2); // written into the program: one that never changes needs no uniform
  material.customProgramCacheKey = () => `crowd:far-damp:${share}`;
  material.onBeforeCompile = shader => {
    shader.uniforms.uDamp = damp;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uDamp;')
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= 1.0 - uDamp * ${share};`);
  };
  return material;
}
