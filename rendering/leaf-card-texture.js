/**
 * The leaf atlas (`leafCardAtlas`, geometry/leaf-atlas.js) as one shared texture: two bytes a texel (tone, coverage), its
 * coverage-keeping mipmaps uploaded as made, so every leaf material of a page samples one texture.
 * @module
 */
import * as THREE from 'three';
import { leafCardAtlas } from '../geometry/leaf-atlas.js';
import { LEAF_CARD_VERTEX_GLSL, LEAF_TWIG } from '../geometry/leaf-cards.js';
import { addShadowCut } from './shadow-depth.js';

/** The shadow cut (`addShadowCut`) of leaf cards: a material whose `userData.shadowCut` is this casts leaf-shaped shadows. */
export const LEAF_CARD_SHADOW = 'leafCards';

let texture = null;
/**
 * The page's leaf atlas texture, made on first call (about 30 ms of drawing leaves, so call it behind a loading bar) and
 * kept: the atlas is a few hundred kilobytes and every leafy plant reads it.
 * @returns {THREE.DataTexture}
 */
export function leafCardTexture() {
  if (texture) return texture;
  const { size, levels } = leafCardAtlas();
  texture = new THREE.DataTexture(levels[0].data, size, size, THREE.RGFormat, THREE.UnsignedByteType);
  texture.mipmaps = levels;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.unpackAlignment = 1; // a row of the smallest mipmaps is two bytes
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

const LEAF_SHADOW_SET_BACK = 0.45; // metres a card's shadow is cast from, away from the light

// The leaf cards' shadow: the shared depth (or distance) material decodes the cards and discards what the colour pass does,
// so a crown casts dappled shade, the sun coming through its gaps, and its own leaves are lit where the sun reaches them.
addShadowCut(LEAF_CARD_SHADOW, material => {
  material.onBeforeCompile = shader => {
    shader.uniforms.uLeafCards = { value: leafCardTexture() };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float aLeaf; varying vec3 vCard;${LEAF_CARD_VERTEX_GLSL}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCard = leafCardOf(aLeaf);')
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
 * Patches a standard material (vertex colours, any lighting model) to draw a plant's leaf cards cut out of the leaf atlas:
 * the card corners' `aLeaf` decoded in the vertex shader (`LEAF_CARD_VERTEX_GLSL`) and every texel under the atlas's coverage
 * threshold discarded, so a plant built of cards shows leaves and not squares under a material that knows nothing of them,
 * and casts their shadow (`LEAF_CARD_SHADOW`, under `installShadowDepth`).
 * Bark and solid foliage are drawn as before. The world's own foliage material (`surfaceMaterial` of kind `leaf`) does this
 * itself; this is for plain materials (an example's, a default's).
 * @param {THREE.Material} material - Patched in place and returned.
 * @returns {THREE.Material}
 */
export function leafCardCutout(material) {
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
  };
  const key = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => (key ? key() : '') + ':leafCards';
  material.userData.shadowCut = LEAF_CARD_SHADOW; // and its shadow is cut as its leaves are
  return material;
}
