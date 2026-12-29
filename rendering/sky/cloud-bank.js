/**
 * A heavy bank of cloud standing over one place: soft billows drawn as quads turned to the viewer (so no sheet is ever seen
 * edge on), each a round mass torn at its rim by drifting noise, dark along the bank's underside and paler over its heaped top,
 * lit from sky and sun by day or night, and thinned near the eye so a flight into it fogs over rather than filling the screen
 * with one flat billow. One instanced draw, no texture.
 *
 * ```js
 * const bank = createCloudBank({ parent: scene, count: 60, radius: 120, depth: 40, base: 160 });
 * bank.update(seconds, 1); // and how much of the day there is
 * ```
 *
 * @level part
 * @need a heavy cloud that hangs over one mountain or one town
 * @module
 */

import * as THREE from 'three';
import { CLOUD_BANK_DEFAULTS, cloudBankPuffs } from '../../geometry/land/cloud-bank.js';
import { clamp } from '../../math/numbers/scalar.js';
import { glslFloat, glslVec3 } from '../gpu/glsl-literal.js';

/** Default linear RGB colours of a grey overcast bank: its shaded underside, its lit top, and the haze at its rims. */
export const CLOUD_BANK_COLORS = {
  shade: [0.3, 0.31, 0.33],
  lit: [0.66, 0.67, 0.68],
  haze: [0.55, 0.56, 0.58],
  sun: [0.85, 0.85, 0.84],
};

// A bank whose strength is below this is not drawn.
const SPENT = 0.002;
// A billow's quad is this many times its radius across each way from its middle: room for its torn rim.
const QUAD = 1.3;

/**
 * Builds a cloud bank's mesh over (x, z): its billows placed by `cloudBankPuffs`.
 * @param {object} [options]
 * @param {THREE.Object3D | null} [options.parent=null] - Scene or group to add the mesh to.
 * @param {number} [options.x=0] - The bank's middle, world X in metres.
 * @param {number} [options.z=0] - The bank's middle, world Z in metres.
 * @param {number} [options.radius=400] - How far it reaches from its middle, in metres.
 * @param {number} [options.base=150] - The height of its underside, in metres.
 * @param {number} [options.depth=120] - How high it heaps over its base at the middle, in metres.
 * @param {number} [options.count=80] - Billows in it.
 * @param {number} [options.size=140] - A middle billow's width, in metres.
 * @param {number} [options.inner=0] - The share of the radius round its middle that is left clear, for a wreath round a peak.
 * @param {number} [options.seed=1] - Seed of its shape.
 * @param {number} [options.opacity=0.92] - A billow's opacity at its heart.
 * @param {number} [options.spread=1.6] - How many times wider than tall each billow is drawn: a bank lies in long heaps.
 * @param {number} [options.near=0.6] - Within this share of a billow's radius of the eye it has thinned to nothing (from twice it).
 * @param {[number, number]} [options.wind=[0.88, 0.47]] - The direction the tearing of its rims drifts, `[x, z]`.
 * @param {{ shade?: number[], lit?: number[], haze?: number[], sun?: number[] }} [options.colors] - Linear RGB palette.
 * @param {THREE.Color} [options.nightTintColor] - Sky or hemisphere colour blended onto the bank at night.
 * @param {() => number} [options.ambientRatio] - Ambient-to-noon light ratio (`0..1`), for an overcast or moonlit floor.
 * @param {number} [options.nightFloor=0.05] - Least share of noon light on a moonless night.
 * @param {number} [options.moonTint=0.55] - Blend towards `nightTintColor` at night.
 * @param {number} [options.renderOrder=7] - Transparent render order.
 * @param {number | null} [options.layer=null] - Three.js render layer, if any.
 * @returns {{
 *   mesh: THREE.Mesh,
 *   material: THREE.ShaderMaterial,
 *   geometry: THREE.InstancedBufferGeometry,
 *   update: (time: number, day: number) => void,
 *   setStrength: (strength: number) => void,
 *   dispose: () => void,
 * }} `update(time, day)` each frame (no allocation): the drift of its rims and its light for the day's share of noon (`day`
 * 0 night, 1 day); `setStrength(0..1)` raises or drops it at once.
 */
export function createCloudBank({
  parent = null,
  opacity = 0.92,
  spread = 1.6,
  near = 0.6,
  wind = [0.88, 0.47],
  colors = CLOUD_BANK_COLORS,
  nightTintColor = new THREE.Color(0.22, 0.28, 0.45),
  ambientRatio = () => 0,
  nightFloor = 0.05,
  moonTint = 0.55,
  renderOrder = 7,
  layer = null,
  ...shape // x, z, radius, base, depth, count, size, inner and seed: cloudBankPuffs's
} = {}) {
  const { base = CLOUD_BANK_DEFAULTS.base, depth = CLOUD_BANK_DEFAULTS.depth } = shape,
    palette = { ...CLOUD_BANK_COLORS, ...colors },
    [sunR, sunG, sunB] = palette.sun,
    puffs = cloudBankPuffs(shape),
    geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('aPuff', new THREE.InstancedBufferAttribute(puffs, 4));
  geometry.instanceCount = puffs.length / 4;

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uTime: { value: 0 },
      uWind: { value: new THREE.Vector2(wind[0], wind[1]).normalize() },
      uLight: { value: new THREE.Color() },
      uStrength: { value: 1 },
    },
    vertexShader: `/* glsl */
      #include <common>
      #include <fog_pars_vertex>
      attribute vec4 aPuff;
      varying vec2 vAt; varying float vHigh, vUp, vSeed, vNear;
      void main(){
        // the quad turned to the eye: the view's own right and up, read back into the world
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float r = aPuff.w * ${glslFloat(QUAD)};
        vec3 offset = (right * position.x * ${glslFloat(spread)} + up * position.y) * r;
        vec3 middle = aPuff.xyz + modelMatrix[3].xyz; // the mesh's place moves the bank; its turn does not turn it
        vec3 p = middle + offset;
        vAt = position.xy;
        vUp = offset.y / r;                                                                      // up or down the billow, in the world
        vHigh = clamp((p.y - modelMatrix[3].y - ${glslFloat(base)}) / ${glslFloat(Math.max(depth, 1))}, 0.0, 1.0);    // up the bank
        vSeed = fract(aPuff.x * 0.0137 + aPuff.z * 0.0091);
        vec4 mvPosition = viewMatrix * vec4(p, 1.0);
        vNear = smoothstep(aPuff.w * ${glslFloat(near)}, aPuff.w * ${glslFloat(near * 2)}, length((viewMatrix * vec4(middle, 1.0)).xyz)); // an eye inside it
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `/* glsl */
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime, uStrength; uniform vec2 uWind; uniform vec3 uLight;
      varying vec2 vAt; varying float vHigh, vUp, vSeed, vNear;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main(){
        vec2 drift = uWind * uTime * 0.012;
        vec2 q = vAt * 2.2 + vSeed * 17.0 + drift;
        float n = vn(q) * 0.62 + vn(q * 2.3 + 5.1 - drift * 1.7) * 0.38;
        float rim = length(vAt) + (n - 0.5) * 0.42;                                                  // torn, never a disc
        float a = (1.0 - smoothstep(0.42, ${glslFloat(1 / QUAD)}, rim)) * ${glslFloat(opacity)} * uStrength * vNear;
        if (a < 0.004) discard;
        // the bank's underside in shade, the tops of its billows and of its heap catching the light
        float lit = smoothstep(-0.55, 0.95, vUp * 0.55 + vHigh * 0.8 + (n - 0.5) * 0.5);
        vec3 col = mix(${glslVec3(palette.shade)}, ${glslVec3(palette.lit)}, lit);
        col = mix(col, ${glslVec3(palette.haze)}, smoothstep(0.3, 0.75, rim) * 0.35);               // its rims thin into haze
        gl_FragColor = vec4(col * uLight, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = renderOrder;
  mesh.frustumCulled = false; // its billows are placed in the shader: the quad's own bounds say nothing of where they stand
  mesh.userData.warmWhenEmpty = true;
  if (layer !== null) mesh.layers.set(layer);
  if (parent) parent.add(mesh);

  const u = material.uniforms;
  function setStrength(strength) {
    u.uStrength.value = clamp(strength, 0, 1);
    mesh.visible = u.uStrength.value > SPENT;
  }
  function update(time, day) {
    u.uTime.value = time;
    u.uLight.value
      .setRGB(sunR, sunG, sunB)
      .lerp(nightTintColor, moonTint * (1 - day))
      .multiplyScalar(Math.max(nightFloor + (1 - nightFloor) * day, ambientRatio()));
  }
  function dispose() {
    if (mesh.parent) mesh.parent.remove(mesh);
    geometry.dispose();
    material.dispose();
  }
  return { mesh, material, geometry, update, setStrength, dispose };
}
