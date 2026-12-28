/**
 * The street maps of several towns side by side in one texture, so that the ground's shader reads one however many towns stand on it. Empty
 * columns between two keep one town's edge from bleeding into the next in the texture's smaller copies. A town that may go dark has a second
 * copy of its map with no lantern light in it, so that putting its lamps out touches neither a shader nor the graphics card.
 *
 * ```js
 * import { packStreetMaps } from 'roamwright/rendering/towns/street-atlas.js';
 *
 * const map = { width: 2, depth: 1, data: new Uint8Array(8).fill(200), dark: true },
 *   atlas = packStreetMaps([map]); // map.x0 is 0 and map.darkX0 is 18: the columns its two copies begin at
 * ```
 *
 * @level place
 * @need the lit and paved streets of several towns drawn by one ground
 * @module
 */
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat } from 'three';
import { onCardOnly } from '../gpu/textures.js';

const GAP = 16, // empty columns between two maps
  LANTERNS = 2; // the channel of a map that holds the lanterns' light

/**
 * Copies a map into the atlas, a row at a time.
 * @param {{ data: Uint8Array, width: number }} atlas
 * @param {{ data: Uint8Array, width: number, depth: number }} map
 * @param {number} x0 The column of the atlas it begins at.
 * @param {boolean} [lit=true] Whether the lanterns' light is copied too.
 */
function copyMap(atlas, map, x0, lit = true) {
  const row = map.width * 4;
  for (let j = 0; j < map.depth; j++) {
    const to = (j * atlas.width + x0) * 4;
    atlas.data.set(map.data.subarray(j * row, (j + 1) * row), to);
    if (!lit) for (let at = to + LANTERNS; at < to + row; at += 4) atlas.data[at] = 0;
  }
}

/**
 * Gives each map its columns, one after another.
 * @param {{ width: number, dark?: boolean }[]} maps Each is given `x0`, and `darkX0` where it is `dark`.
 * @param {number} gap
 * @returns {number} How many columns they take in all.
 */
function placeMaps(maps, gap) {
  let x = 0;
  for (const map of maps) {
    map.x0 = x;
    x += map.width + gap;
    if (!map.dark) continue;
    map.darkX0 = x;
    x += map.width + gap;
  }
  return x - gap;
}

/**
 * Packs them.
 *
 * @param {{ data: Uint8Array | null, width: number, depth: number, dark?: boolean, x0?: number, darkX0?: number }[]} maps One at least, four bytes to
 *   a texel, the third the lanterns' light. Each is given `x0`, the column it begins at, and where it is `dark`, `darkX0`, that of its copy
 *   without lanterns; its `data` is let go.
 * @param {object} [options]
 * @param {number} [options.gap=16] Empty columns between two.
 * @returns {import('three').DataTexture} The atlas, smoothed and with its smaller copies; its bytes are let go once they are on the card.
 */
export function packStreetMaps(maps, { gap = GAP } = {}) {
  const width = placeMaps(maps, gap),
    height = Math.max(...maps.map(map => map.depth)),
    atlas = { data: new Uint8Array(width * height * 4), width };
  for (const map of maps) {
    copyMap(atlas, map, map.x0);
    if (map.dark) copyMap(atlas, map, map.darkX0, false);
    map.data = null;
  }
  const texture = new DataTexture(atlas.data, width, height, RGBAFormat);
  Object.assign(texture, { minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, needsUpdate: true });
  return onCardOnly(texture);
}
