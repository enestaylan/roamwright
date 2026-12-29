/**
 * Leaf cards under a material: cut out of the shared leaf atlas (`leafCardTexture`, plant-textures.js), and their shadow cut the
 * same way.
 *
 * ```js
 * const leaves = leafCardCutout(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }));
 * ```
 *
 * @level matter
 * @need leaves on flat cards, cut out by a texture, their shadows too
 * @module
 */
import * as THREE from 'three';
import { LEAF_CARD_VERTEX_GLSL, LEAF_TWIG } from '../../geometry/plants/leaf-cards.js';
import { TREE_SWAY_GLSL, WIND_SWAY_GLSL } from '../../motion/weather/wind.js';
import { barkTexture, leafCardTexture } from './plant-textures.js';
import { addShadowCut } from './shadow-depth.js';
import { thinSurfaceLight } from './surface-light.js';

/**
 * A two-sided material for a plant grown in parts. The same material draws the whole plant and its lighter forms.
 * `foliageMaterial({ light: {}, bark: true })` lets light through the leaves and shows the relief of the wood.
 * @param {object} [o]
 * @param {number} [o.roughness=0.88] The surface roughness.
 * @param {Partial<typeof CROWN_LIGHT>} [o.light] Light through the crown, as in {@link leafCardCutout}. Omit for opaque leaves.
 * @param {boolean} [o.bark=false] Show the bark where the wood has it.
 * @param {number} [o.bias=0] How fine the leaves stay with distance, in mip levels.
 * @returns {THREE.Material} For a mesh or a stand of instances.
 */
export function foliageMaterial({ roughness = 0.88, light, bark, bias } = {}) {
  return leafCardCutout(new THREE.MeshStandardMaterial({ vertexColors: true, roughness, side: THREE.DoubleSide }), light, { bark, bias });
}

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

// The bark a tree's wood was grown with (`aBark`): its colour, warm where it has parted and mossy to the north and on top, and its relief in the light. Plain until it is painted.
const BARK = {
  colour: /* glsl */ `
        float barkStands = 0.0;
        if (vBark.z > 0.5) {
          vec2 bark = texture(uBark, vec3(vBark.xy, floor(vBark.z) - 1.0)).rg;
          if (bark.g > 0.0) {
            float mossy = (fract(vBark.z) - 0.05) / 0.9, damp = 0.3 - 0.35 * normalize(vWood + vec3(0.0, 0.0, 1e-4)).z + 0.6 * max(vWood.y, 0.0);
            diffuseColor.rgb *= bark.g * 1.55 * mix(vec3(1.12, 0.94, 0.8), vec3(0.98, 1.0, 1.02), smoothstep(0.1, 0.6, bark.r)) * (0.62 + 0.5 * bark.r);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.1, 0.035), smoothstep(0.22, 0.5, mossy * damp * (0.4 + bark.r)) * 0.8);
            barkStands = 0.012 * bark.r; // metres
          }
        }`,
  lie: /* glsl */ `#include <normal_fragment_maps>
        if (vBark.z > 0.5) {
          float close = 1.0 - smoothstep(10.0, 26.0, length(vViewPosition));
          vec3 across = dFdx(vViewPosition), up = dFdy(vViewPosition), r1 = cross(up, normal), r2 = cross(normal, across); float det = dot(across, r1);
          vec3 lie = abs(det) * normal - close * sign(det) * (dFdx(barkStands) * r1 + dFdy(barkStands) * r2); float far = dot(lie, lie);
          if (far > 1e-20) normal = lie * inversesqrt(far);
        }`,
};

/**
 * Patches a standard material (vertex colours, any lighting model) to draw a plant's leaf cards cut out of the leaf atlas:
 * the card corners' `aLeaf` decoded in the vertex shader (`LEAF_CARD_VERTEX_GLSL`) and every texel under the atlas's coverage
 * threshold discarded, so a plant built of cards shows leaves and not squares under a material that knows nothing of them,
 * and casts their shadow (`LEAF_CARD_SHADOW`, under `installShadowDepth`).
 * Bark and solid foliage are drawn as before. The world's own foliage material (`surfaceMaterial` of kind `leaf`) does this
 * itself; this is for plain materials (an example's, a default's).
 * @param {THREE.Material} material - Patched in place and returned.
 * @param {Partial<typeof CROWN_LIGHT>} [light] - The light in the crown, as {@link CROWN_LIGHT}: what is not said is as there; without it, no light comes through.
 * @param {object} [own]
 * @param {boolean} [own.bark=false] - Whether the wood wears the bark it was grown with; plain in its own colour unless told.
 * @param {number} [own.bias=0] - Under 0, a crown farther off is cut out of finer leaves than its size asks for: more sky through needles, and a little more to flicker.
 * @returns {THREE.Material}
 */
export function leafCardCutout(material, light, { bark = false, bias = 0 } = {}) {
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
          vec2 leafTexel = texture2D(uLeafCards, vCard.xy${bias ? `, ${bias.toFixed(2)}` : ''}).rg;
          if (leafTexel.g < 0.5 || !gl_FrontFacing) discard; // a card has both faces written: only the one turned to the eye draws
          diffuseColor.rgb *= 0.2 + 1.08 * leafTexel.r;
        }`,
      );
    if (bark) {
      shader.uniforms.uBark = { value: barkTexture() };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aBark; varying vec3 vBark, vWood;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBark = aBark; vWood = normal;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vBark, vWood; uniform mediump sampler2DArray uBark;')
        .replace('#include <map_fragment>', `#include <map_fragment>${BARK.colour}`)
        .replace('#include <normal_fragment_maps>', BARK.lie);
    }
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
  material.customProgramCacheKey = () =>
    (key ? key() : '') + ':leafCards' + (bark ? ':bark' : '') + (bias || '') + (light ? JSON.stringify({ ...CROWN_LIGHT, ...light }) : '');
  material.userData.shadowCut = LEAF_CARD_SHADOW; // and its shadow is cut as its leaves are
  return material;
}
