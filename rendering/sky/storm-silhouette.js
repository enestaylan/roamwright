/**
 * A shape looming in a storm (`createStormSilhouetteMaterial`): the shape drawn as darker dust where it stands, torn by the dust
 * blowing across it, its grazing edges and its feet lost in the air. Any geometry takes it: the world supplies the shape and
 * drives `show` (how much of it is there), `time` and the `light` the dust holds.
 *
 * ```js
 * const shape = new THREE.Mesh(geometry, createStormSilhouetteMaterial());
 * ```
 *
 * @level part
 * @need something huge that looms in a dust storm
 * @module
 */

import * as THREE from 'three';
import { VALUE_NOISE_3D_GLSL } from './curtain-sheets.js';

/**
 * Create the `THREE.ShaderMaterial` of a shape looming in blown dust, fogged with the scene.
 *
 * @param {object} [options]
 * @param {{ value: number }} [options.show={ value: 1 }] - How much of the shape is there (`0..1`).
 * @param {{ value: number }} [options.time={ value: 0 }] - Elapsed time in seconds: the dust tears across the shape.
 * @param {{ value: THREE.Color }} [options.light={ value: new THREE.Color(1, 0.84, 0.66) }] - The light the dust holds.
 * @returns {THREE.ShaderMaterial}
 */
export function createStormSilhouetteMaterial({
  show = { value: 1 },
  time = { value: 0 },
  light = { value: new THREE.Color(1, 0.84, 0.66) },
} = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uShow: show, uTime: time, uLight: light },
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 vLocal, vN, vView;
      void main(){
        vLocal = position;
        vN = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform float uShow, uTime; uniform vec3 uLight;
      varying vec3 vLocal, vN, vView;
      ${VALUE_NOISE_3D_GLSL}
      void main(){
        float face = abs(dot(normalize(vN), vView));
        float tear = ffbm(vLocal * vec3(0.05, 0.07, 0.05) + vec3(uTime * 0.35, -uTime * 0.5, 0.0));
        float a = uShow * smoothstep(0.05, 0.6, face) * smoothstep(0.15, 0.45, tear + 0.1) * (0.3 + 0.7 * smoothstep(4.0, 22.0, vLocal.y));
        vec3 col = mix(vec3(0.05, 0.032, 0.02), vec3(0.22, 0.14, 0.08), tear) * uLight;
        gl_FragColor = vec4(col, a * 0.92);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
