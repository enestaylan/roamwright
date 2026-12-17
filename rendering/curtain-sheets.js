/**
 * Animated dust and falling-water curtain sheets:
 * 1) Concentric rising billowing dust curtains (`dustCurtainGeometry`, `createDustCurtainMaterial`,
 *    `createDustCurtain`) shaded with 3D value-noise fBm, silhouette grazing fade, and directional
 *    near-side thinning.
 * 2) Glossy streaked falling-water curtains (`createFallingWaterMaterial`, `createFallingWaterSheets`)
 *    for fountains, spillways and cascades.
 * @module
 */

import * as THREE from 'three';
import { DUST_CURTAIN_SHAPE, dustCurtainArrays, cascadeArrays } from '../geometry/curtain-sheets.js';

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

/** Default parameters for {@link createFallingWaterMaterial}. */
export const FALLING_WATER_DEFAULTS = Object.freeze({
  color: 0xe4f0f2,
  roughness: 0.1,
  metalness: 0,
  opacity: 0.42,
  foam: 0,
  cacheKey: 'falling-water',
  renderOrder: 6,
});

/**
 * Build a Three.js `BufferGeometry` for concentric rising dust curtains using {@link dustCurtainArrays}.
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

/**
 * Create a glossy, transparent falling-water `MeshStandardMaterial` whose alpha breaks into downward
 * streaming strands driven by `time.value` (seconds). A geometry's optional `aFade` attribute (0 to 1, 1 where absent) says
 * how far its water has come on, as {@link cascadeArrays}' `fade` does where a river's falls come on over its surface.
 *
 * @param {object} [options]
 * @param {{ value: number }} [options.time] - Elapsed time uniform handle in seconds.
 * @param {number} [options.color=FALLING_WATER_DEFAULTS.color] - Base water sRGB hex colour.
 * @param {number} [options.roughness=FALLING_WATER_DEFAULTS.roughness] - Surface roughness.
 * @param {number} [options.metalness=FALLING_WATER_DEFAULTS.metalness] - Metallic factor.
 * @param {number} [options.opacity=FALLING_WATER_DEFAULTS.opacity] - Base sheet opacity.
 * @param {number} [options.foam=FALLING_WATER_DEFAULTS.foam] - 0 to 1: how far the water is broken white, as a river's falls are
 *   over rock: its strands broader and closer, the sheet nearly whole between them and lit by its own white, so it reads white
 *   from every side rather than as a glassy veil.
 * @param {string} [options.cacheKey=FALLING_WATER_DEFAULTS.cacheKey] - `customProgramCacheKey` value.
 * @returns {THREE.MeshStandardMaterial}
 */
export function createFallingWaterMaterial({
  time = { value: 0 },
  color = FALLING_WATER_DEFAULTS.color,
  roughness = FALLING_WATER_DEFAULTS.roughness,
  metalness = FALLING_WATER_DEFAULTS.metalness,
  opacity = FALLING_WATER_DEFAULTS.opacity,
  foam = FALLING_WATER_DEFAULTS.foam,
  cacheKey = FALLING_WATER_DEFAULTS.cacheKey,
} = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: roughness + (1 - roughness) * foam,
    metalness,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  mat.emissive.set(color).multiplyScalar(0.35 * foam);
  mat.defaultAttributeValues = { aFade: [1] }; // whole where a sheet's geometry says nothing of coming on
  const broken = { value: foam };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uFall = time;
    sh.uniforms.uFoam = broken;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFall;\nattribute float aFade;\nvarying float vFade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFall = uv;\nvFade = aFade;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFall;\nvarying float vFade;\nuniform float uFall, uFoam;')
      .replace(
        '#include <alphatest_fragment>',
        `/* glsl */
      float strand = smoothstep(0.2, 0.95, 0.5 + 0.5 * sin(vFall.x * mix(211.0, 70.0, uFoam) + sin(vFall.x * 37.0) * 3.0));
      float run = fract(vFall.y * 2.6 + uFall * 1.7 + sin(vFall.x * 91.0) * 0.4);
      float body = mix(0.2, 0.78, uFoam);
      diffuseColor.a *= (body + (1.0 - body) * strand) * (mix(0.4, 0.85, uFoam) + mix(0.6, 0.15, uFoam) * smoothstep(0.0, 0.6, run))
        * smoothstep(0.0, 1.0, vFade + 0.35 * (strand - 0.5) * (1.0 - vFade));
      #include <alphatest_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => cacheKey;
  return mat;
}

/**
 * Assemble animated falling-water fountain curtains and foam splash rings sharing one
 * {@link createFallingWaterMaterial} under `parent`.
 *
 * @param {THREE.Object3D | null} parent - Destination group (or `null`).
 * @param {object} options
 * @param {{ x: number, y?: number, z: number }} [options.origin={ x: 0, y: 0, z: 0 }] - World placement offset in metres.
 * @param {Array<{ topRadius: number, bottomRadius: number, height: number, y: number, segments?: number }>} [options.cylinders=[]] - Open-ended conical fall curtains.
 * @param {Array<{ innerRadius: number, outerRadius: number, y: number, segments?: number }>} [options.rings=[]] - Horizontal landing-foam rings.
 * @param {Array<{lip:number[],toe:number[],width:number}>} [options.streams] - Free-falling ribbons in local space.
 * @param {(x:number,z:number)=>number} [options.ground] - Lower surface for the ribbons.
 * @param {number} [options.renderOrder=FALLING_WATER_DEFAULTS.renderOrder] - Mesh `renderOrder`.
 * @param {string} [options.cacheKey=FALLING_WATER_DEFAULTS.cacheKey] - Shader program cache key.
 * @param {number} [options.color] - The water's colour; `roughness`, `metalness`, `opacity` and `foam` as {@link createFallingWaterMaterial} takes them.
 * @returns {{ meshes: THREE.Mesh[], material: THREE.MeshStandardMaterial, setTime: (t: number) => void, dispose: () => void }}
 */
export function createFallingWaterSheets(
  parent,
  {
    origin = { x: 0, y: 0, z: 0 },
    streams = [],
    ground,
    cylinders = [],
    rings = [],
    renderOrder = FALLING_WATER_DEFAULTS.renderOrder,
    cacheKey = FALLING_WATER_DEFAULTS.cacheKey,
    color,
    roughness,
    metalness,
    opacity,
    foam,
  } = {},
) {
  const time = { value: 0 };
  const material = createFallingWaterMaterial({ time, color, roughness, metalness, opacity, foam, cacheKey });
  const geometries = [
    ...cylinders.map(({ topRadius, bottomRadius, height, y, segments = 32 }) =>
      new THREE.CylinderGeometry(topRadius, bottomRadius, height, segments, 1, true).translate(0, y, 0),
    ),
    ...rings.map(({ innerRadius, outerRadius, y, segments = 32 }) =>
      new THREE.RingGeometry(innerRadius, outerRadius, segments).rotateX(-Math.PI / 2).translate(0, y, 0),
    ),
  ];
  if (streams.length) {
    const { position, uv, fade, index } = cascadeArrays(streams, ground);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('aFade', new THREE.BufferAttribute(fade, 1));
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    geo.computeVertexNormals();
    geometries.push(geo);
  }
  const meshes = geometries.map(geo => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(origin.x, origin.y ?? 0, origin.z);
    m.renderOrder = renderOrder;
    if (parent) parent.add(m);
    return m;
  });
  return {
    meshes,
    material,
    setTime: t => {
      time.value = t;
    },
    dispose() {
      for (const m of meshes) m.removeFromParent();
      for (const geo of geometries) geo.dispose();
      material.dispose();
    },
  };
}
