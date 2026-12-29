/**
 * Leaf cards under a material: cut out of the shared leaf atlas (`leafCardTexture`, plant-textures.js), and their shadow cut the
 * same way.
 *
 * @level matter
 * @module
 */
import * as THREE from 'three';
import { LEAF_CARD_VERTEX_GLSL, LEAF_TWIG } from '../../geometry/plants/leaf-cards.js';
import { TREE_SWAY_GLSL, WIND_SWAY_GLSL } from '../../motion/weather/wind.js';
import { leafCardTexture } from './plant-textures.js';
import { addShadowCut } from './shadow-depth.js';
import { thinSurfaceLight } from './surface-light.js';

/** The shadow cut (`addShadowCut`) of leaf cards: a material whose `userData.shadowCut` is this casts leaf-shaped shadows. */
export const LEAF_CARD_SHADOW = 'leafCards';

const LEAF_SHADOW_SET_BACK = 0.45; // metres a card's shadow is cast from, away from the light

// The wind the shadows move in: still air until a material that sways says which wind it stands in.
const shadowWind = {
  uTime: { value: 0 },
  uWind: { value: new THREE.Vector3() },
  uWindAxis: { value: new THREE.Vector2(1, 0) },
};
/**
 * Has the leaf cards' shadows sway as the plants do: called by the material that moves them, before a shadow is drawn.
 * @param {{uTime: object, uWind: object, uWindAxis: object}} uniforms - The wind's own uniforms (`createWind`) and the clock's.
 */
export const leafShadowWind = uniforms => Object.assign(shadowWind, uniforms);

// The leaf cards' shadow: the shared depth (or distance) material decodes the cards and discards what the colour pass does,
// so a crown casts dappled shade, the sun coming through its gaps, and its own leaves are lit where the sun reaches them.
addShadowCut(LEAF_CARD_SHADOW, material => {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shadowWind, { uLeafCards: { value: leafCardTexture() } });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nattribute float aLeaf; varying vec3 vCard; uniform float uTime; uniform vec3 uWind; uniform vec2 uWindAxis;${WIND_SWAY_GLSL}${TREE_SWAY_GLSL}${LEAF_CARD_VERTEX_GLSL}`,
      )
      // the shade moves as the tree does
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvCard = leafCardOf(aLeaf);\n#ifdef USE_INSTANCING\ntransformed += treeSway(instanceMatrix, position, aLeaf);\n#endif',
      )
      // a card is written on both faces at one place, so unmoved it would shade itself and every card a hand's breadth
      // behind it: it casts from a little further from the light, and the leaves in front of it still shade it
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>\nif (vCard.z > 0.5) { mvPosition.z -= ${LEAF_SHADOW_SET_BACK.toFixed(2)}; gl_Position = projectionMatrix * mvPosition; }` +
          // a twig is left out of the map: thinner than its texels, it would only be drawn for nothing
          `\nif (aLeaf < ${(LEAF_TWIG + 0.5).toFixed(1)}) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCard; uniform sampler2D uLeafCards;')
      .replace(
        '#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\nif (vCard.z > 0.5 && texture2D(uLeafCards, vCard.xy).g < 0.5) discard;',
      );
  };
  material.customProgramCacheKey = () => LEAF_CARD_SHADOW;
});

/**
 * The light in a crown of leaf cards, for `leafCardCutout`: a leaf lets the sun and the sky through, and each throws light on the next, so that no side of a tree is black.
 */
export const CROWN_LIGHT = Object.freeze({
  sky: 0.35, // how much of the sky comes through a leaf from behind
  sun: 0.3, // and of the sun
  glow: 0.5, // how much brighter its rim is when the sun stands behind it
  lift: 1.6, // times the sky's light that the leaves have among themselves
});

/**
 * Patches a standard material (vertex colours, any lighting model) to draw a plant's leaf cards cut out of the leaf atlas:
 * the card corners' `aLeaf` decoded in the vertex shader (`LEAF_CARD_VERTEX_GLSL`) and every texel under the atlas's coverage
 * threshold discarded, so a plant built of cards shows leaves and not squares under a material that knows nothing of them,
 * and casts their shadow (`LEAF_CARD_SHADOW`, under `installShadowDepth`).
 * Bark and solid foliage are drawn as before. The world's own foliage material (`surfaceMaterial` of kind `leaf`) does this
 * itself; this is for plain materials (an example's, a default's).
 * @param {THREE.Material} material - Patched in place and returned.
 * @param {Partial<typeof CROWN_LIGHT>} [light] - The light in the crown, as {@link CROWN_LIGHT}: what is not said is as there; without it, no light comes through.
 * @returns {THREE.Material}
 */
export function leafCardCutout(material, light) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    shader.uniforms.uLeafCards = { value: leafCardTexture() };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float aLeaf; varying vec3 vCard;${LEAF_CARD_VERTEX_GLSL}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCard = leafCardOf(aLeaf);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCard; uniform sampler2D uLeafCards;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        if (vCard.z > 0.5) {
          vec2 leafTexel = texture2D(uLeafCards, vCard.xy).rg;
          if (leafTexel.g < 0.5 || !gl_FrontFacing) discard; // a card has both faces written: only the one turned to the eye draws
          diffuseColor.rgb *= 0.2 + 1.08 * leafTexel.r;
        }`,
      );
    if (!light) return;
    const { sky, sun, glow, lift } = { ...CROWN_LIGHT, ...light };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>\nif (vCard.z > 0.5) reflectedLight.indirectDiffuse *= ${lift.toFixed(3)};`,
      )
      .replace('#include <opaque_fragment>', thinSurfaceLight({ sky, sun, glow, where: 'vCard.z' }));
  };
  const key = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => (key ? key() : '') + ':leafCards' + (light ? JSON.stringify({ ...CROWN_LIGHT, ...light }) : '');
  material.userData.shadowCut = LEAF_CARD_SHADOW; // and its shadow is cut as its leaves are
  return material;
}
