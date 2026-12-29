/**
 * Animated dust curtains: concentric rising billowing sheets (`dustCurtainGeometry`, `createDustCurtainMaterial`,
 * `createDustCurtain`) shaded with 3D value-noise fBm, silhouette grazing fade, and directional near-side thinning.
 *
 * ```js
 * const dust = createDustCurtain({ parent: scene, rings: [14], height: 12 });
 * dust.update(seconds, 0.8, 0.9);
 * ```
 *
 * @level part
 * @need walls of dust that whirl round a place
 * @module
 */

import * as THREE from 'three';
import { DUST_CURTAIN_SHAPE, dustCurtainArrays } from '../../geometry/rooms/curtain-sheets.js';

/** Small 3D hash-based value noise and 3-octave fBm GLSL snippet for local-space volumetric sheets. */
export const VALUE_NOISE_3D_GLSL = /* glsl */ `
  float fh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float fn3(vec3 x){
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(fh(i), fh(i + vec3(1, 0, 0)), f.x), mix(fh(i + vec3(0, 1, 0)), fh(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(fh(i + vec3(0, 0, 1)), fh(i + vec3(1, 0, 1)), f.x), mix(fh(i + vec3(0, 1, 1)), fh(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float ffbm(vec3 p){ return 0.5 * fn3(p) + 0.3 * fn3(p * 2.03 + 7.1) + 0.2 * fn3(p * 4.1 + 3.7); }
`;

/** Default parameters for {@link createDustCurtainMaterial} and {@link createDustCurtain}. */
export const DUST_CURTAIN_DEFAULTS = Object.freeze({
  ...DUST_CURTAIN_SHAPE,
  beforeOpacity: 0.3,
  renderOrder: 8,
});

/**
 * Build a Three.js `BufferGeometry` for concentric rising dust curtains using {@link geometry/rooms/curtain-sheets!dustCurtainArrays | dustCurtainArrays}.
 *
 * @param {Parameters<typeof dustCurtainArrays>[0]} [options]
 * @returns {THREE.BufferGeometry}
 */
export function dustCurtainGeometry(options = {}) {
  const { position, uv, index } = dustCurtainArrays(options);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  return geo;
}

/**
 * Create the animated billowing dust curtain `THREE.ShaderMaterial`. Callers may supply shared
 * `{ value }` uniform handles (`show`, `time`, `light`, `ahead`) to drive multiple storm elements
 * in lockstep with zero per-frame allocations.
 *
 * @param {object} [options]
 * @param {{ value: number }} [options.show] - Curtain rise/opacity uniform (`0..1`).
 * @param {{ value: number }} [options.time] - Elapsed time uniform in seconds.
 * @param {{ value: THREE.Color }} [options.light] - Ambient tint colour uniform.
 * @param {{ value: THREE.Vector2 }} [options.ahead] - Horizontal unit vector toward the viewer/reference point.
 * @param {number} [options.beforeOpacity=DUST_CURTAIN_DEFAULTS.beforeOpacity] - Opacity multiplier on the near side facing `ahead`.
 * @returns {THREE.ShaderMaterial}
 */
export function createDustCurtainMaterial({
  show = { value: 1 },
  time = { value: 0 },
  light = { value: new THREE.Color(1, 0.84, 0.66) },
  ahead = { value: new THREE.Vector2(1, 0) },
  beforeOpacity = DUST_CURTAIN_DEFAULTS.beforeOpacity,
} = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uShow: show,
      uTime: time,
      uLight: light,
      uAhead: ahead,
      uBefore: { value: beforeOpacity },
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      uniform vec2 uAhead;
      varying vec2 vSt; varying float vFace, vNear;
      void main(){
        vSt = uv;
        vec3 out_ = normalize(vec3(position.x, 0.0, position.z));
        vNear = dot(out_.xz, uAhead);                                                                // +1 on the side toward the spring
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vFace = abs(dot(normalize(normalMatrix * out_), normalize(-mvPosition.xyz)));
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform float uShow, uTime, uBefore; uniform vec3 uLight;
      varying vec2 vSt; varying float vFace, vNear;
      ${VALUE_NOISE_3D_GLSL}
      void main(){
        vec3 p = vec3(vSt.x - uTime * 0.25, vSt.y * 3.2 - uTime * 0.45, uTime * 0.05);
        float n = ffbm(p), fine = fn3(p * 3.7 + n * 2.0), h = vSt.y / (0.35 + 0.65 * uShow);         // the storm stands up as it rises
        float crest = 1.0 - smoothstep(0.45 + 0.35 * n, 0.95 + 0.1 * fine, h);                      // torn into plumes at the top
        float body = smoothstep(0.42, 0.78, n * 0.75 + fine * 0.25 + (1.0 - h) * 0.3);               // billows, thicker low
        float a = body * crest * uShow * 0.42 * smoothstep(0.08, 0.5, vFace) * mix(1.0, uBefore, smoothstep(-0.2, 0.5, vNear));
        float lit = smoothstep(0.3, 0.85, n + h * 0.25 - fine * 0.15);                                // the billows' tops catch the light
        vec3 col = mix(vec3(0.3, 0.19, 0.1), vec3(0.95, 0.72, 0.46), lit) * (0.85 + 0.3 * fine) * uLight;
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

/**
 * Convenience builder creating a positioned dust-curtain mesh, geometry, material and zero-allocation
 * `update(time, show, day)` helper.
 *
 * @param {object} [options]
 * @param {THREE.Object3D | null} [options.parent=null] - Optional parent group.
 * @param {number} [options.x=0] - World X position in metres.
 * @param {number} [options.y=0] - Base elevation in metres.
 * @param {number} [options.z=0] - World Z position in metres.
 * @param {number} [options.renderOrder=DUST_CURTAIN_DEFAULTS.renderOrder] - Mesh `renderOrder`.
 * @returns {{ mesh: THREE.Mesh, geometry: THREE.BufferGeometry, material: THREE.ShaderMaterial, update: (time: number, show?: number, day?: number) => void, dispose: () => void }}
 */
export function createDustCurtain(options = {}) {
  const { parent = null, x = 0, y = 0, z = 0, renderOrder = DUST_CURTAIN_DEFAULTS.renderOrder } = options;
  const geometry = dustCurtainGeometry(options);
  const material = createDustCurtainMaterial(options);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.renderOrder = renderOrder;
  if (parent) parent.add(mesh);
  const u = material.uniforms;
  return {
    mesh,
    geometry,
    material,
    update(time, show = 1, day = 1) {
      u.uTime.value = time;
      u.uShow.value = show;
      u.uLight.value.setRGB(1, 0.84, 0.66).multiplyScalar(0.35 + 0.65 * day);
      mesh.visible = show > 0.002;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
