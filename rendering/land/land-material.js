/**
 * A land's ground material: one standard material whose program a world builds up in layers, each laid in at a named hook
 * of Three's shaders, so the ground reads the maps its sheets were baked into (`geometry/land/land.js`) and draws a world's own
 * covers, rock, towns and weather. The engine assembles the program; every layer's GLSL and every uniform is the world's.
 *
 * A hook is the name of one of Three's shader chunks (`common`, `begin_vertex`, `map_fragment`, `normal_fragment_maps`,
 * `emissivemap_fragment`, ...): the layer's text takes the place of its `#include <name>` line, so a layer that keeps
 * Three's own work there starts with that line itself. Layers are laid in the order given. Lighting bindings that rewrite
 * the program after its layers (a ground's photographic light, a sky's openness) are `after` steps.
 *
 * Every variant a world draws (its ground, and the meshes laid over it and lit by their own normals) has its own `cacheKey`,
 * so each is one program compiled once; variants of one sheet share the same uniform objects, so the maps they read are on
 * the card once. The ground's regional variants, compiled from its own program by defines, and patches laid into it after it is
 * made are `rendering/materials/land-variants.js`.
 *
 * ```js
 * const ground = createLandMaterial({
 *   parameters: { roughness: 1 },
 *   fragment: { '#include <color_fragment>': 'diffuseColor.rgb *= 0.9;' },
 *   cacheKey: 'meadow',
 * });
 * ```
 *
 * @level matter
 * @need a ground's material built up in layers of your own GLSL
 * @module
 */

import * as THREE from 'three';

/**
 * Lay a world's layers into a shader's text.
 * @param {string} text - The shader's text, as Three hands it to `onBeforeCompile`.
 * @param {Record<string, string>} layers - Each hook's layer, by the name of the chunk it takes the place of, in order.
 * @returns {string} The text with each `#include <hook>` line replaced by its layer.
 */
export function layShader(text, layers) {
  for (const hook in layers) text = text.replace(`#include <${hook}>`, layers[hook]);
  return text;
}

/**
 * Make a land's ground material.
 * @param {object} options
 * @param {THREE.MeshStandardMaterialParameters} [options.parameters] - The standard material's own (a detail `map`,
 *   `roughness`, `metalness`, ...).
 * @param {Array<Record<string, { value: unknown }>>} [options.uniforms] - Tables of uniforms copied into the program, in order,
 *   when it is built: shared tables keep their objects, so a value set later reaches every variant that reads it.
 * @param {Record<string, string> | (() => Record<string, string>)} [options.vertex] - The vertex shader's layers, by hook (see
 *   {@link layShader}), or a function giving them when the program is built, so their text is not held between builds.
 * @param {Record<string, string> | (() => Record<string, string>)} [options.fragment] - The fragment shader's layers, the same way.
 * @param {Array<(shader: THREE.WebGLProgramParametersWithUniforms) => void>} [options.after] - Steps run on the program after
 *   its layers, in order (lighting bindings that rewrite the finished text).
 * @param {string} options.cacheKey - The variant's program key: a distinct key for every distinct set of layers.
 * @returns {THREE.MeshStandardMaterial}
 */
export function createLandMaterial({ parameters = {}, uniforms = [], vertex = {}, fragment = {}, after = [], cacheKey }) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, ...parameters });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, ...uniforms);
    shader.vertexShader = layShader(shader.vertexShader, typeof vertex === 'function' ? vertex() : vertex);
    shader.fragmentShader = layShader(shader.fragmentShader, typeof fragment === 'function' ? fragment() : fragment);
    for (const step of after) step(shader);
  };
  material.customProgramCacheKey = () => cacheKey;
  return material;
}

/**
 * The bottom of deep water, in its mesh's own colours: nothing of it is told apart through the water over it.
 * @returns {THREE.MeshStandardMaterial}
 */
export const deepBedMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });

/**
 * A sheet's map as a texture for a land material to read: one texel to a point, filtered and mipmapped so that ground far off keeps
 * its detail, in sRGB where it holds colour and not where it holds data. The texture is the sheet's own array: nothing is copied.
 * @param {{ stride: number, rows: number }} sheet - The sheet the map was packed for (`geometry/land/land-sheet.js`).
 * @param {Uint8Array} data - The map: `format`'s bytes to a point, row by row.
 * @param {THREE.PixelFormat} format - The map's format.
 * @param {boolean} [srgb=false] - Whether its bytes are colour in sRGB.
 * @returns {THREE.DataTexture}
 */
export function sheetTexture(sheet, data, format, srgb = false) {
  const texture = new THREE.DataTexture(data, sheet.stride, sheet.rows, format);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
