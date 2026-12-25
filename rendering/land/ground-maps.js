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
 * A map of numbers as a texture: neither mipmapped nor in any colour space, blended between its texels.
 * @param {Uint8Array | Float32Array} data - Its texels, row by row. Fractions are stored as half floats, bytes as they are.
 * @param {number} width - Texels to a row.
 * @param {number} height - And its rows.
 * @param {object} [options]
 * @param {number} [options.channels=4] - Numbers to a texel: 1, 2 or 4.
 * @param {boolean} [options.blended=true] - Whether it is blended between texels: not where neighbours hold numbers of different things.
 * @param {boolean} [options.kept=false] - Whether the page's own copy stays once the map is on the card, for a map that is changed later.
 * @param {boolean} [options.isBaked=true] - Whether its numbers are in it: else set `needsUpdate` once they are, and nothing goes to the
 *   card before.
 * @returns {THREE.DataTexture}
 */
export function groundMap(data, width, height, { channels = 4, blended = true, kept = false, isBaked = true } = {}) {
  const isFraction = data instanceof Float32Array,
    texture = new THREE.DataTexture(
      isFraction ? halfFloats(data) : data,
      width,
      height,
      { 1: THREE.RedFormat, 2: THREE.RGFormat, 4: THREE.RGBAFormat }[channels],
      isFraction ? THREE.HalfFloatType : THREE.UnsignedByteType,
    );
  texture.minFilter = texture.magFilter = blended ? THREE.LinearFilter : THREE.NearestFilter;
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
