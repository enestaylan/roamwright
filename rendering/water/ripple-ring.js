/**
 * The stuff of one ring that spreads on water: a dark trough behind a bright crest, growing and fading by itself from the moment written with it.
 *
 * ```js
 * const ring = createRippleRingMaterial({ time: { value: 0 } });
 * ```
 *
 * @level matter
 * @need a ring that spreads on the water where something fell in
 * @module
 */
import * as THREE from 'three';

/**
 * Expanding water-ripple ring material: each ring instance carries its start timestamp in `aRise`, grows in the vertex shader
 * from `uTime - aRise`, and shades a dark trough behind a bright crest in the fragment shader so rings read over light and dark
 * water alike.
 *
 * @param {object} options
 * @param {{ value: number }} options.time Shared world clock uniform in seconds.
 * @param {number} [options.color=0xe8eef2] Crest tint hex.
 * @param {number} [options.inner=0.78] Inner radius of the ring geometry as a fraction of its unit outer radius.
 * @param {number} [options.life=3.2] Ring lifetime in seconds.
 * @param {number} [options.grow=0.45] Expansion rate in metres per second.
 * @param {[number, number, number]} [options.trough=[0.03, 0.05, 0.06]] Linear RGB colour of the inner ripple trough.
 * @param {string} [options.key='lake-rings'] `customProgramCacheKey` identifying this shader variant.
 * @returns {THREE.MeshBasicMaterial}
 */
export function createRippleRingMaterial({
  time,
  color = 0xe8eef2,
  inner = 0.78,
  life = 3.2,
  grow = 0.45,
  trough = [0.03, 0.05, 0.06],
  key = 'lake-rings',
}) {
  const ringVs = /* glsl */ `
        float age = uTime - aRise;
        vEdge = length(transformed.xz);
        transformed.xz *= 0.04 + age * ${grow.toFixed(2)};
        vFade = age < 0.0 || age > ${life.toFixed(2)} ? 0.0 : pow(1.0 - age / ${life.toFixed(2)}, 2.0);`;
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = time;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aRise; uniform float uTime; varying float vFade; varying float vEdge;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + ringVs);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFade; varying float vEdge;')
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `#include <opaque_fragment>
        float k = (vEdge - ${inner.toFixed(2)}) / ${(1 - inner).toFixed(2)};
        gl_FragColor.rgb = mix(vec3(${trough[0].toFixed(2)}, ${trough[1].toFixed(2)}, ${trough[2].toFixed(2)}), gl_FragColor.rgb, smoothstep(0.45, 0.6, k));
        gl_FragColor.a *= vFade * sin(3.1416 * k);`,
      );
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
