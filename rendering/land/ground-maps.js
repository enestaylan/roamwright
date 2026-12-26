/**
 * Maps a land's ground is drawn from, baked over a stretch of it: a mask of what is paved, the distance to the nearest of many lanes, any
 * number a shader asks for at a place. A map is given with its rectangle, the vector (x, z, 1 / width, 1 / depth) by which a shader finds
 * its place on it: `(vWP.xz - rect.xy) * rect.zw`, 0 to 1 within.
 *
 * ```js
 * import { bakeGroundMask } from 'roamwright/rendering/land/ground-maps.js';
 *
 * // a round court of paving, forty metres across, fading over its last two metres
 * const paved = bakeGroundMask({ x: -25, z: -25, width: 50, depth: 50, step: 0.5 }, (x, z) => (20 - Math.hypot(x, z)) / 2);
 * ```
 *
 * What a town's bake has worked out (its streets, lawns, litter) goes into the ground's shader under names of the world's own:
 *
 * ```js
 * import { groundMap, groundMapsStep } from 'roamwright/rendering/land/ground-maps.js';
 * import { patchLandMaterial } from 'roamwright/rendering/materials/land-variants.js';
 *
 * const streets = groundMap(new Uint8Array(64 * 64 * 4), 64, 64, { smaller: true });
 * // the ground's shader now has `uStreet`, and the rectangle it covers, `uStreetR`: `vec2 at = (vWP.xz - uStreetR.xy) * uStreetR.zw;`
 * const step = groundMapsStep({ maps: { uStreet: streets }, rect: [-32, -32, 1 / 64, 1 / 64], rectName: 'uStreetR', define: 'USE_STREETS' });
 * // patchLandMaterial(ground, step, ':streets');
 * ```
 *
 * @level matter
 * @need a map baked over a stretch of ground, for its shader to read
 * @module
 */

import * as THREE from 'three';
import { clamp } from '../../math/numbers/scalar.js';
import { onCardOnly } from '../gpu/textures.js';

function halfFloats(numbers) {
  const halves = new Uint16Array(numbers.length);
  for (let k = 0; k < halves.length; k++) halves[k] = THREE.DataUtils.toHalfFloat(numbers[k]);
  return halves;
}

/**
 * A map of numbers as a texture: in no colour space, blended between its texels.
 * @param {Uint8Array | Float32Array} data - Its texels, row by row. Fractions are stored as half floats, bytes as they are.
 * @param {number} width - Texels to a row.
 * @param {number} height - And its rows.
 * @param {object} [options]
 * @param {number} [options.channels=4] - Numbers to a texel: 1, 2 or 4.
 * @param {boolean} [options.blended=true] - Whether it is blended between texels: not where neighbours hold numbers of different things.
 * @param {boolean} [options.smaller=false] - Whether it has its smaller copies (mipmaps), for a map read far away as well as near.
 * @param {boolean} [options.kept=false] - Whether the page's own copy stays once the map is on the card, for a map that is changed later.
 * @param {boolean} [options.isBaked=true] - Whether its numbers are in it: else set `needsUpdate` once they are, and nothing goes to the
 *   card before.
 * @returns {THREE.DataTexture}
 */
export function groundMap(data, width, height, { channels = 4, blended = true, smaller = false, kept = false, isBaked = true } = {}) {
  const isFraction = data instanceof Float32Array,
    texture = new THREE.DataTexture(
      isFraction ? halfFloats(data) : data,
      width,
      height,
      { 1: THREE.RedFormat, 2: THREE.RGFormat, 4: THREE.RGBAFormat }[channels],
      isFraction ? THREE.HalfFloatType : THREE.UnsignedByteType,
    );
  texture.minFilter = texture.magFilter = blended ? THREE.LinearFilter : THREE.NearestFilter;
  if (smaller) {
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
  }
  if (isBaked) texture.needsUpdate = true;
  return kept ? texture : onCardOnly(texture);
}

/**
 * Bakes a mask: how much of each place is something, 0 to 1, in one byte.
 * @param {{ x: number, z: number, width: number, depth: number, step: number }} place - Its corner of least x and z, its breadth along
 *   both, and the metres from one texel to the next.
 * @param {(x: number, z: number) => number} shareAt - The share at a place; below 0 and above 1 count as 0 and 1.
 * @returns {{ texture: THREE.DataTexture, rect: THREE.Vector4 }} The map and its rectangle.
 */
export function bakeGroundMask({ x, z, width, depth, step }, shareAt) {
  const columns = Math.round(width / step),
    rows = Math.round(depth / step),
    texels = new Uint8Array(columns * rows);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) texels[j * columns + i] = 255 * clamp(shareAt(x + (i + 0.5) * step, z + (j + 0.5) * step), 0, 1);
  return { texture: groundMap(texels, columns, rows, { channels: 1 }), rect: new THREE.Vector4(x, z, 1 / width, 1 / depth) };
}

/**
 * Lays out a field of numbers over a stretch of ground, for marks that each write only the texels near them.
 * @param {{ x0: number, z0: number, x1: number, z1: number }} bounds - The stretch, metres: its first and last texels' centres.
 * @param {number} step - Metres from one texel to the next.
 * @param {number[]} empty - What a texel holds where nothing is written, a number for each channel.
 * @returns {{ data: Float32Array, columns: number, rows: number, rect: THREE.Vector4, near: Function }} The numbers, the field's size, its
 *   rectangle, and `near(x0, z0, x1, z1, write)`, which calls `write(texel, x, z)` for every texel whose centre lies within those bounds.
 */
export function groundField({ x0, z0, x1, z1 }, step, empty) {
  const columns = Math.ceil((x1 - x0) / step) + 1,
    rows = Math.ceil((z1 - z0) / step) + 1,
    data = new Float32Array(columns * rows * empty.length);
  for (let k = 0; k < data.length; k++) data[k] = empty[k % empty.length];
  return {
    data,
    columns,
    rows,
    rect: new THREE.Vector4(x0 - step / 2, z0 - step / 2, 1 / (columns * step), 1 / (rows * step)),
    near(left, top, right, bottom, write) {
      const from = Math.max(0, Math.ceil((left - x0) / step)),
        to = Math.min(columns - 1, Math.floor((right - x0) / step)),
        last = Math.min(rows - 1, Math.floor((bottom - z0) / step));
      for (let j = Math.max(0, Math.ceil((top - z0) / step)); j <= last; j++)
        for (let i = from; i <= to; i++) write(j * columns + i, x0 + i * step, z0 + j * step);
    },
  };
}

/**
 * The maps of a land's farms, as `createSettledGround` reads them, from the plan of its fields.
 * @param {object} survey - What `createFieldSurvey` draws: the fields' own map `data` and their `lots`, both `width` by `height` texels of
 *   `scale` metres from the corner (`x`, `z`), and `bend`, how their lines bend, `bendWidth` by `bendHeight`, in `bendRange` metres.
 * @returns {Record<string, { value: unknown }>} The uniforms `uFields`, `uFieldR`, `uLots`, `uFieldBend` and `uFieldBendRange`. The page's own
 *   copies of the maps are let go once they are on the card.
 */
export function fieldMapUniforms({ x, z, scale, width, height, data, lots, bend, bendWidth, bendHeight, bendRange }) {
  return {
    uFields: { value: groundMap(data, width, height) },
    uFieldR: { value: new THREE.Vector4(x, z, 1 / (width * scale), 1 / (height * scale)) },
    uLots: { value: groundMap(lots, width, height) },
    uFieldBend: { value: groundMap(bend, bendWidth, bendHeight, { channels: 2 }) },
    uFieldBendRange: { value: bendRange },
  };
}

/**
 * Writes texels over a part of a map that is on the card already.
 * @param {THREE.WebGLRenderer} renderer - The renderer the map is drawn by.
 * @param {THREE.Texture} texture - The map, four bytes to a texel.
 * @param {{ left: number, top: number, width: number, height: number }} place - The part, in texels.
 * @param {Uint8Array} texels - Its new texels, row by row.
 */
export function patchGroundMap(renderer, texture, { left, top, width, height }, texels) {
  renderer.copyTextureToTexture(new THREE.DataTexture(texels, width, height), texture, null, new THREE.Vector2(left, top));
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
    uniforms = {
      ...Object.fromEntries(names.map(name => [name, { value: maps[name] }])),
      [rectName]: { value: new THREE.Vector4(...rect) },
    },
    head = `${define ? `#define ${define}\n` : ''}uniform sampler2D ${names.join(', ')}; uniform vec4 ${rectName};\n`;
  return shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = head + shader.fragmentShader;
    if (windows) shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', WINDOWS_ON_GROUND);
  };
}
