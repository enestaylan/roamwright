/**
 * What whole trees are drawn with (`createTrees`, `standPlaceTrees`): leaves the sun shines through, that keep a green light among themselves where it does
 * not reach, each tree a little yellower or bluer than the next; bark with its own ridges; and all of it moving in the wind, its shade with it.
 *
 * ```js
 * const bark = createTreeMaterial({ wind: createWind() });
 * standPlaceTrees(place, { parent, camera, kinds, material: bark.material });
 * bark.update(seconds); // each frame
 * ```
 *
 * It wants instanced trees of `partsGeometry`: `aLeaf` tells leaf from wood, `aBark` where on its bark a point lies. By the metre of screen it costs what a plain
 * standard material does: the sun's shadow is read once.
 *
 * @level part
 * @need trees whose leaves the light comes through, stirring in the wind
 * @module
 */
import * as THREE from 'three';
import { TREE_SWAY_GLSL, WIND_SWAY_GLSL } from '../../motion/weather/wind.js';
import { leafCardCutout, leafShadowWind } from '../materials/leaf-card-texture.js';
import { barkTexture } from '../materials/plant-textures.js';

/**
 * How leaves take the light, all as shares of the light that falls on them: `about`, what a crown gives back however it is turned, for its leaves lie all ways;
 * `through`, what comes through a leaf from behind, and `toward`, that much more where one looks into the sun; `among`, what goes from leaf to leaf where the sun
 * itself does not reach; `glow`, the colour of light that has come through a leaf. `hue`: how far one tree's leaves stray from the next one's.
 */
export const TREE_LIGHT = Object.freeze({
  about: 0.3,
  through: 0.42,
  toward: 1.1,
  among: 0.085,
  glow: Object.freeze([1.22, 1.3, 0.42]),
  hue: 0.16,
});

const fixed = number => number.toFixed(4),
  STILL = { uWind: { value: new THREE.Vector3() }, uWindAxis: { value: new THREE.Vector2(1, 0) } };

const lightOf = ({ about, through, toward, glow }) => /* glsl */ `
// a leaf is lit from behind too: its shadow is read there as well
#define LIT_FROM -1.1
varying vec3 vBark; varying vec2 vTree; uniform mediump sampler2DArray uBark;
void leafLight(const in vec3 lamp, const in vec3 toLamp, const in vec3 facing, const in vec3 eye, const in vec3 tone, inout vec3 sum) {
  if (vCard.z < 0.5) return;
  float turned = dot(facing, toLamp), into = max(-dot(eye, toLamp), 0.0);
  vec3 back = vec3(${fixed(about)} * (1.0 - max(turned, 0.0)));
  back += vec3(${glow.map(fixed).join(', ')}) * (${fixed(through)} * smoothstep(0.35, -0.9, turned) + ${fixed(toward)} * into * into * into * into);
  sum += lamp * tone * back * RECIPROCAL_PI;
}`;

// Every light passes through RE_Direct: it is wrapped once the program's own is known, within main.
const WRAPPED = /* glsl */ `
#if defined( STANDARD ) && defined( RE_Direct )
#undef RE_Direct
#define RE_Direct( lampA, placeA, facingA, eyeA, coatA, stuffA, sumA ) { RE_Direct_Physical( lampA, placeA, facingA, eyeA, coatA, stuffA, sumA ); leafLight( lampA.color, lampA.direction, facingA, eyeA, stuffA.diffuseContribution, sumA.directDiffuse ); }
#endif
#include <lights_fragment_begin>`;

// The leaves' own colour, one tree's warmer than the next one's, and the bark's ridges.
const coloured = ({ hue }) => /* glsl */ `
#include <color_fragment>
if (vCard.z > 0.5) {
  // a spray is no board: one seen along its plane thins out to nothing before its edge would show as a line
  vec3 cardWay = cross(dFdx(vViewPosition), dFdy(vViewPosition));
  float facing = abs(dot(cardWay, vViewPosition)) * inversesqrt(max(dot(cardWay, cardWay) * dot(vViewPosition, vViewPosition), 1e-20));
  if (texture2D(uLeafCards, vCard.xy).g < 1.02 - 0.52 * smoothstep(0.03, 0.26, facing)) discard;
  diffuseColor.rgb *= vec3(1.0 + ${fixed(hue)} * vTree.x, 1.0 + ${fixed(hue * 0.25)} * vTree.x, 1.0 - ${fixed(hue * 0.8)} * vTree.x) * (1.0 + ${fixed(hue * 0.5)} * vTree.y);
} else if (vBark.z > 0.5) {
  vec2 bark = texture(uBark, vec3(vBark.xy, floor(vBark.z) - 1.0)).rg;
  diffuseColor.rgb *= bark.g * 1.594;
  // the inner bark, where the outer has parted, is warm; what has long stood in the weather is grey
  diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1.1, 0.95, 0.82), vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))), smoothstep(0.1, 0.6, bark.r) * 0.55);
}`;

const amongLeaves = ({ among }) => /* glsl */ `
#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
  if (vCard.z > 0.5) reflectedLight.indirectDiffuse += material.diffuseContribution * vec3(0.94, 1.1, 0.62) * directionalLights[0].color * (${fixed(among)} * RECIPROCAL_PI * max(0.0, 0.5 + directionalLights[0].direction.y * 0.5));
#endif`;

/**
 * @param {object} [options]
 * @param {{ uniforms: object } | (() => { uniforms: object } | null | undefined) | null} [options.wind=null] The world's wind (`createWind`), or what gives it once it blows: it
 *   is asked as the trees are first drawn. Without one they stand still.
 * @param {Partial<typeof TREE_LIGHT>} [options.light] Changes to {@link TREE_LIGHT}.
 * @param {number} [options.roughness=0.72] Of leaf and bark: a leaf is waxy and takes a little of the sky.
 * @returns {{ material: THREE.MeshStandardMaterial, update: (seconds: number) => void }} `update`, once a frame, with the world's seconds: the wind's time.
 */
export function createTreeMaterial({ wind = null, light = {}, roughness = 0.72 } = {}) {
  const look = { ...TREE_LIGHT, ...light },
    uTime = { value: 0 },
    material = leafCardCutout(new THREE.MeshStandardMaterial({ vertexColors: true, roughness, side: THREE.DoubleSide })),
    cut = material.onBeforeCompile,
    key = `trees:${JSON.stringify(look)}`;
  material.name = 'trees';
  material.onBeforeCompile = (shader, renderer) => {
    const blows = (typeof wind === 'function' ? wind() : wind)?.uniforms,
      { uWind, uWindAxis } = blows ?? STILL;
    cut.call(material, shader, renderer);
    Object.assign(shader.uniforms, { uTime, uWind, uWindAxis, uBark: { value: barkTexture() } });
    if (blows) leafShadowWind({ uTime, uWind, uWindAxis }); // their shade moves with them
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nattribute vec3 aBark; varying vec3 vBark; varying vec2 vTree; uniform float uTime; uniform vec3 uWind; uniform vec2 uWindAxis;${WIND_SWAY_GLSL}${TREE_SWAY_GLSL}`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
vBark = aBark; vTree = vec2(0.0);
#ifdef USE_INSTANCING
  transformed += treeSway(instanceMatrix, position, aLeaf);
  vTree = fract(sin(vec2(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233)), dot(instanceMatrix[3].xz, vec2(39.346, 11.135)))) * 43758.5453) * 2.0 - 1.0;
#endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${lightOf(look)}`)
      .replace('#include <color_fragment>', coloured(look))
      .replace('#include <lights_fragment_begin>', WRAPPED)
      .replace('#include <lights_fragment_end>', amongLeaves(look));
  };
  material.customProgramCacheKey = () => key;
  return {
    material,
    update(seconds) {
      uTime.value = seconds;
    },
  };
}
