/**
 * The light that screens throw on the street: on the ground, the houses, the cars and the people, each in the colours that the screens
 * show at that moment and from the side they stand on. Every time it is told to, the card reckons how bright each screen is by now,
 * and from that the light at every few metres of the place and at several heights, once for all that stands there; a material then
 * only looks it up, so forty screens cost a wall no more than one.
 *
 * ```js
 * import { createScreenLight } from 'roamwright/rendering/light/screen-light.js';
 *
 * const light = createScreenLight(screens, { bounds: { x0: -40, x1: 60, z0: -40, z1: 60 }, uniforms: city }); // `cityUniforms()`
 * loop(({ seconds, renderer }) => {
 *   screens.update(seconds);
 *   light.update(renderer);
 * });
 * ```
 *
 * The town's walls, its cars and its people read it by themselves (`cityUniforms`); a material of one's own takes `screenLightAt` into
 * its shader, or goes through `putUnderScreens`.
 *
 * @level matter
 * @need the light of screens and large signs on a street, in their own colours
 * @module
 */

import * as THREE from 'three';
import { disposeFullScreen, fullScreen, quadCamera } from '../picture/post-quad.js';
import { screenPictures } from './screen-pictures.js';

const LAYERS = 5; // heights at which the light is known
const BASE = 3; // metres from the ground to the second of them; each further step is twice as long
const EYES = [4, 3]; // places at which a piece of a screen is looked at for its mean colour

/** What `screenLightAt` reads, dark until a {@link createScreenLight} fills it. */
export function screenLightUniforms() {
  const dark = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  dark.needsUpdate = true;
  return {
    uScreenLight: { value: dark },
    uScreenLightRect: { value: new THREE.Vector4(0, 0, 1, 1) },
    uScreenLightGrid: { value: new THREE.Vector4(0, 0, 0, 0) },
  };
}

/** The declarations with `vec3 screenLightAt(vec3 at, vec3 way)`: the light that falls at a place of the world on a face turned that way, as a
 * share of what a white wall would throw back; without screens it costs one comparison. */
export const screenLightRead = /* glsl */ `
#ifndef SCREEN_LIGHT_READ
#define SCREEN_LIGHT_READ
uniform sampler2D uScreenLight; uniform highp vec4 uScreenLightRect, uScreenLightGrid;
vec3 screenLightAt(vec3 at, vec3 way) {
  if (uScreenLightGrid.w <= 0.0) return vec3(0.0);
  vec2 p = (at.xz - uScreenLightRect.xy) * uScreenLightRect.zw, edge = smoothstep(0.0, 0.04, p) * smoothstep(1.0, 0.96, p);
  if (edge.x * edge.y <= 0.0) return vec3(0.0);
  p = clamp(p, uScreenLightGrid.xy, 1.0 - uScreenLightGrid.xy);
  float layer = clamp(log2(1.0 + max(at.y - uScreenLightGrid.z, 0.0) / ${BASE.toFixed(1)}), 0.0, ${(LAYERS - 1).toFixed(1)} - 0.001), low = floor(layer), up = layer - low;
  vec4 turned = vec4(way, 1.0); vec3 shone;
  for (int i = 0; i < 3; i++) {
    float x = (float(i) + p.x) / 3.0;
    shone[i] = dot(mix(textureLod(uScreenLight, vec2(x, (low + p.y) / ${LAYERS}.0), 0.0), textureLod(uScreenLight, vec2(x, (low + 1.0 + p.y) / ${LAYERS}.0), 0.0), up), turned);
  }
  return max(shone, 0.0) * edge.x * edge.y * uScreenLightGrid.w;
}
#endif
`;

const corner = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// how bright each piece of a screen is, one pixel to a piece
const brightness = /* glsl */ `
precision highp float; precision highp int;
uniform highp sampler2D uLights; uniform float uScreenSeconds, uScreenLevel;
${screenPictures}
out vec4 lit;
void main() {
  int n = int(gl_FragCoord.x); vec4 one = texelFetch(uLights, ivec2(n, 1), 0), two = texelFetch(uLights, ivec2(n, 2), 0); int panel = int(one.w + 0.5);
  vec4 size = texelFetch(uScreens, ivec2(0, panel), 0); vec3 sum = vec3(0.0);
  for (int j = 0; j < ${EYES[1]}; j++) for (int i = 0; i < ${EYES[0]}; i++) sum += screenPicture(panel, vec2(mix(two.x, two.y, (float(i) + 0.5) / ${EYES[0]}.0), (float(j) + 0.5) / ${EYES[1]}.0), min(size.x, size.y) * 0.2, uScreenSeconds);
  lit = vec4(sum / ${EYES[0] * EYES[1]}.0 * uScreenLevel * texelFetch(uScreens, ivec2(1, panel), 0).z, 1.0);
}`;

// the light at each place: for each of the three colours one picture, for each height one under the other; in it the way the light
// comes from, as long as it is strong, and what comes from everywhere
const field = many => /* glsl */ `
precision highp float; precision highp int;
uniform highp sampler2D uLights; uniform sampler2D uBright; uniform vec4 uRect; uniform vec2 uCells; uniform float uFoot;
out vec4 shone;
void main() {
  ivec2 at = ivec2(gl_FragCoord.xy), cells = ivec2(uCells); int hue = at.x / cells.x, layer = at.y / cells.y;
  vec3 here = vec3(0.0); here.xz = uRect.xy + (vec2(at - ivec2(hue, layer) * cells) + 0.5) / uCells * uRect.zw; here.y = uFoot + ${BASE.toFixed(1)} * (exp2(float(layer)) - 1.0) + (layer == 0 ? 0.6 : 0.0);
  shone = vec4(0.0);
  for (int n = 0; n < ${many}; n++) {
    vec4 zero = texelFetch(uLights, ivec2(n, 0), 0), one = texelFetch(uLights, ivec2(n, 1), 0); vec3 to = zero.xyz - here;
    // the light comes from the part of it that is nearest rather than from its middle
    to.xz += one.xy * clamp(-dot(to.xz, one.xy), -one.z, one.z) * 0.6; to.y -= clamp(to.y, -zero.w, zero.w) * 0.6;
    float away = dot(to, to), area = 4.0 * one.z * zero.w; vec3 way = to / sqrt(max(away, 0.01));
    float seen = max(0.0, -dot(way, vec3(-one.y, 0.0, one.x)));
    float share = seen * area / (3.14159 * away + area) * texelFetch(uBright, ivec2(n, 0), 0)[hue];
    shone += vec4(way * 0.67, 0.33) * share;
  }
}`;

/**
 * Makes the light of screens.
 *
 * @param {ReturnType<typeof import('./screens.js').createScreens>} screens
 * @param {object} o
 * @param {{ x0: number, x1: number, z0: number, z1: number }} o.bounds The part of the place it is reckoned for, metres.
 * @param {object} o.uniforms Those that the materials share, with {@link screenLightUniforms} among them, as `cityUniforms` has; it fills them.
 * @param {number} [o.foot=0] The ground's height.
 * @param {number} [o.cell=2.5] Metres from one place to the next.
 * @param {number} [o.strength=1] Of the light, for a scene whose screens are drawn darker than they shine.
 * @returns {{ update: (renderer: THREE.WebGLRenderer) => void, setStrength: (strength: number) => void, dispose: () => void }} `update` reckons it as the screens are now.
 */
export function createScreenLight(screens, { bounds: { x0, x1, z0, z1 }, uniforms, foot = 0, cell = 2.5, strength = 1 }) {
  const { lights } = screens,
    many = lights.length,
    cells = [Math.ceil((x1 - x0) / cell), Math.ceil((z1 - z0) / cell)],
    data = new Float32Array(many * 3 * 4);
  if (!many) throw new RangeError('There is no screen to give light.');
  lights.forEach(({ panel, middle, along: [ax, az], half, part }, i) => {
    const long = Math.hypot(ax, az) || 1e-6;
    data.set([...middle, half], i * 4);
    data.set([ax / long, az / long, long, panel], (many + i) * 4);
    data.set([...part, 0, 0], (2 * many + i) * 4);
  });
  const table = new THREE.DataTexture(data, many, 3, THREE.RGBAFormat, THREE.FloatType),
    plain = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false },
    bright = new THREE.WebGLRenderTarget(many, 1, { ...plain, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }),
    map = new THREE.WebGLRenderTarget(cells[0] * 3, cells[1] * LAYERS, {
      ...plain,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });
  table.needsUpdate = true;
  const pass = (fragmentShader, own) => {
      const material = new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: corner,
        fragmentShader,
        uniforms: own,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
      return { scene: fullScreen(material), material };
    },
    looks = pass(brightness, { ...screens.uniforms, uLights: { value: table } }),
    reckons = pass(field(many), {
      uLights: { value: table },
      uBright: { value: bright.texture },
      uRect: { value: new THREE.Vector4(x0, z0, x1 - x0, z1 - z0) },
      uCells: { value: new THREE.Vector2(...cells) },
      uFoot: { value: foot },
    }),
    camera = quadCamera();
  uniforms.uScreenLight.value = map.texture;
  uniforms.uScreenLightRect.value.set(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0));
  uniforms.uScreenLightGrid.value.set(0.5 / cells[0], 0.5 / cells[1], foot, 0);
  return {
    update(renderer) {
      const before = renderer.getRenderTarget(),
        xr = renderer.xr.enabled;
      renderer.xr.enabled = false;
      renderer.setRenderTarget(bright);
      renderer.render(looks.scene, camera);
      renderer.setRenderTarget(map);
      renderer.render(reckons.scene, camera);
      renderer.setRenderTarget(before);
      renderer.xr.enabled = xr;
      uniforms.uScreenLightGrid.value.w = strength;
    },
    setStrength(to) {
      strength = to;
    },
    dispose() {
      uniforms.uScreenLightGrid.value.w = 0;
      for (const { material, scene } of [looks, reckons]) {
        material.dispose();
        disposeFullScreen(scene);
      }
      table.dispose();
      bright.dispose();
      map.dispose();
    },
  };
}

/**
 * Lets a lit material of any make take the light of screens, over whatever it does to its shader itself. Before it is first drawn.
 *
 * @param {THREE.Material} material
 * @param {ReturnType<typeof screenLightUniforms>} uniforms
 * @param {string} [world] The shader's matrix from what is drawn to the world; `ANY_WORLD` (`lamp-light.js`) fits copies too.
 * @returns {THREE.Material} The same one.
 */
export function putUnderScreens(material, uniforms, world = 'modelMatrix') {
  const compile = material.onBeforeCompile,
    key = Object.hasOwn(material, 'customProgramCacheKey') ? material.customProgramCacheKey : () => compile.toString();
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    const { uScreenLight, uScreenLightRect, uScreenLightGrid } = uniforms;
    Object.assign(shader.uniforms, { uScreenLight, uScreenLightRect, uScreenLightGrid });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vScreenAt, vScreenWay;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>\n  vScreenAt = (${world} * vec4(transformed, 1.0)).xyz; vScreenWay = mat3(${world}) * objectNormal;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vScreenAt, vScreenWay;\n${screenLightRead}`)
      .replace(
        '#include <lights_fragment_end>',
        '#include <lights_fragment_end>\n  reflectedLight.directDiffuse += diffuseColor.rgb * screenLightAt(vScreenAt, normalize(vScreenWay) * (gl_FrontFacing ? 1.0 : -1.0));',
      );
  };
  material.customProgramCacheKey = () => key.call(material) + ':under-screens';
  return material;
}
