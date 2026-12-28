/**
 * Stone that glows from within: jade, amber or alabaster with a light in it. It is polished and takes the light of its place, gives back a colour
 * of its own out of its depth where one looks straight at it, and is brightest along its rims, where light would come through. So a thing of it
 * reads against the dark from far off.
 *
 * ```js
 * import { Mesh, SphereGeometry } from 'three';
 * import { createLitRimStone } from 'roamwright/rendering/materials/lit-rim-stone.js';
 *
 * const amber = createLitRimStone({ color: 0x9a5a14, glow: 0x3a1a04, rim: [1, 0.6, 0.2], heart: [0.12, 0.05, 0.01] });
 * const bead = new Mesh(new SphereGeometry(0.2), amber);
 * const husk = createLitRimStone({ opacity: 0.4 }); // seen through, but for its rims
 * ```
 *
 * @level part
 * @need jade, amber or alabaster lit from within, a statue or a spirit whose edges shine in the dark
 * @module
 */
import { MeshStandardMaterial } from 'three';

/** What it is unless told: a green jade. `rim` and `heart` are linear RGB. */
export const LIT_RIM_STONE = Object.freeze({
  color: 0x23845a, // sRGB, under the light of its place
  glow: 0x0a4426, // sRGB, the same all over
  rim: Object.freeze([0.4, 1, 0.62]), // the light along its edges
  heart: Object.freeze([0.01, 0.12, 0.05]), // the light out of its depth, where it faces one
  narrow: 2.6, // how narrow the rim is: 1 half of a ball, 6 a thread
  roughness: 0.14,
  metalness: 0.06,
});

const glsl = numbers => `vec3(${numbers.map(n => Number(n).toFixed(4)).join(', ')})`;

/**
 * Makes it.
 *
 * @param {object} [options] What differs from {@link LIT_RIM_STONE}.
 * @param {number} [options.color] sRGB, under the light of its place.
 * @param {number} [options.glow] sRGB, the light it has all over.
 * @param {number[]} [options.rim] The light along its edges, linear RGB; over 1 it blooms.
 * @param {number[]} [options.heart] The light out of its depth, linear RGB.
 * @param {number} [options.narrow] How narrow the rim is.
 * @param {number} [options.roughness]
 * @param {number} [options.metalness]
 * @param {number} [options.opacity=1] Under 1 what lies in it is seen through it where it faces one; the rims stay solid.
 * @returns {MeshStandardMaterial} Two of one look share their program.
 */
export function createLitRimStone({ opacity = 1, ...options } = {}) {
  const { color, glow, rim, heart, narrow, roughness, metalness } = { ...LIT_RIM_STONE, ...options },
    material = new MeshStandardMaterial({ color, emissive: glow, roughness, metalness }),
    clear = opacity < 1,
    light = `
      { float facing = abs(dot(normal, normalize(vViewPosition))), aslant = pow(1.0 - min(facing, 1.0), ${Number(narrow).toFixed(3)});
        totalEmissiveRadiance += ${glsl(rim)} * aslant + ${glsl(heart)} * facing;${clear ? '\n        diffuseColor.a = mix(diffuseColor.a, 1.0, aslant);' : ''} }`;
  if (clear) Object.assign(material, { opacity, transparent: true, depthWrite: false });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>${light}`);
  };
  material.customProgramCacheKey = () => `lit-rim-stone:${light}`;
  return material;
}
