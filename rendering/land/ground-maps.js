/**
 * Maps laid over a piece of a land's ground: what a bake has worked out of a town's streets and gardens, read by the ground's shader over the rectangle
 * it covers. The maps go in under names of their own, so that a world's own pieces of the shader can read them.
 *
 * ```js
 * import { groundMapTexture, groundMapsStep } from 'roamwright/rendering/land/ground-maps.js';
 * import { patchLandMaterial } from 'roamwright/rendering/land/land-material.js';
 *
 * const streets = groundMapTexture(new Uint8Array(64 * 64 * 4), 64, 64, 4);
 * // the ground's shader now has `uStreet`, and the rectangle it covers, `uStreetR`: `vec2 at = (vWP.xz - uStreetR.xy) * uStreetR.zw;`
 * const step = groundMapsStep({ maps: { uStreet: streets }, rect: [-32, -32, 1 / 64, 1 / 64], rectName: 'uStreetR', define: 'USE_STREETS' });
 * // patchLandMaterial(ground, step, ':streets');
 * ```
 *
 * @level matter
 * @need a baked map of streets, lawns or litter on a land's ground
 * @module
 */
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat, RGBAFormat, RGFormat, Vector4 } from 'three';
import { onCardOnly } from '../gpu/textures.js';

const FORMATS = { 1: RedFormat, 2: RGFormat, 4: RGBAFormat };

/**
 * A map as a texture, filtered and with its smaller copies; its numbers are let go once the graphics card has them.
 *
 * @param {Uint8Array} data Its texels, row by row.
 * @param {number} wide In texels.
 * @param {number} high In texels.
 * @param {1 | 2 | 4} channels How many numbers a texel has.
 * @returns {DataTexture}
 */
export function groundMapTexture(data, wide, high, channels) {
  const texture = new DataTexture(data, wide, high, FORMATS[channels]);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return onCardOnly(texture);
}

/**
 * GLSL for the ground after its own glow: by night the lit windows of a street throw warm light on the ground before them. It reads the light map of the
 * town's lamps (`uLampMap` over `uLampR`): its green, the windows of houses built in detail, and from 60 to 120 m from the eye on its blue, those the
 * far houses would have lit.
 */
export const WINDOWS_ON_GROUND = `/* glsl */
#include <emissivemap_fragment>
      if (uNight > 0.01) { vec2 wuv = (vWP.xz - uLampR.xy) * uLampR.zw; if (wuv.x > 0.0 && wuv.x < 1.0 && wuv.y > 0.0 && wuv.y < 1.0) {
        vec3 wl = texture2D(uLampMap, wuv).rgb; float win = max(wl.g, wl.b * smoothstep(60.0, 120.0, length(vViewPosition)));
        totalEmissiveRadiance += vec3(1.0, 0.6, 0.28) * diffuseColor.rgb * (win * uNight * 3.0); } }`;

/**
 * A step for a ground's material that gives its shader the maps. It holds the maps alone, and none of what they were baked from.
 *
 * @param {object} options
 * @param {Record<string, import('three').Texture>} options.maps The maps by the names the shader reads them under.
 * @param {number[]} options.rect Where they lie: `[x0, z0, 1 / wide, 1 / deep]`, metres.
 * @param {string} [options.rectName='uGroundMapR'] The name of that in the shader, a `vec4`.
 * @param {string} [options.define] A name to define, by which pieces of the shader know that the maps are there.
 * @param {boolean} [options.windows=false] Whether lit windows throw their light on the ground (`WINDOWS_ON_GROUND`).
 * @returns {(shader: { uniforms: object, fragmentShader: string }) => void}
 */
export function groundMapsStep({ maps, rect, rectName = 'uGroundMapR', define, windows = false }) {
  const names = Object.keys(maps),
    uniforms = { ...Object.fromEntries(names.map(name => [name, { value: maps[name] }])), [rectName]: { value: new Vector4(...rect) } },
    head = `${define ? `#define ${define}\n` : ''}uniform sampler2D ${names.join(', ')}; uniform vec4 ${rectName};\n`;
  return shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = head + shader.fragmentShader;
    if (windows) shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', WINDOWS_ON_GROUND);
  };
}
