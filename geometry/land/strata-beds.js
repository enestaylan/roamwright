/**
 * The layers of a rock: how thick each is, how hard and of what colour.
 *
 * ```js
 * const { bedAt, bedProfile } = createBedProfile({ seed: 7, bedRange: [-20, 180], bandThickness: [16, 40] });
 * bedProfile.hard[bedAt(40)]; // how hard the layer 40 m up is, 0 to 1
 * ```
 *
 * @level matter
 * @need the layers of a rock, thick and thin, hard and soft
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';

const STEP = 0.1; // metres between two entries of the lookup by height

// Lays layers upward from `from` until past `to`. `next()` gives the coming layers as [thickness, hardness, tint].
function layColumn(from, to, next) {
  const column = { top: [], thick: [], hard: [], tint: [], index: null };
  let y = from;
  while (y < to)
    for (const [thick, hard, tint] of next()) {
      y += thick;
      column.top.push(y);
      column.thick.push(thick);
      column.hard.push(hard);
      column.tint.push(tint);
    }
  column.index = new Int16Array(Math.ceil((y - from) / STEP));
  for (let i = 0, layer = 0; i < column.index.length; i++) {
    while (column.top[layer] < from + (i + 0.5) * STEP) layer++;
    column.index[i] = layer;
  }
  return column;
}

/**
 * The layers of a bedded rock from bottom to top: beds of 0.9 to 8 m in packages of massive hard ones, thin soft ones and
 * middling ones, and the great bands many beds thick that a face shows from far off as walls and benches. Heights are metres
 * across the bedding.
 *
 * @param {object} options
 * @param {number} [options.seed=0] Seed of the layers.
 * @param {[number, number]} options.bedRange Heights the beds are laid between.
 * @param {[number, number]} options.bandThickness Thinnest and thickest band.
 * @returns `bedAt(height)` and `bandAt(height)` give the index of a layer in `bedProfile` and `bandProfile` (arrays `top`, `thick`,
 *   `hard` from 0 to 1 and `tint` from 0 to 1); `column(width)` samples the beds for a shader.
 */
export function createBedProfile({ seed = 0, bedRange, bandThickness }) {
  const [from, to] = bedRange;
  const bedRandom = mulberry32(seed * 7 + 311);
  const bedProfile = layColumn(from, to, () => {
    const kind = bedRandom(),
      massive = kind < 0.36,
      thin = kind < 0.66,
      count = massive ? 1 + ((bedRandom() * 2) | 0) : thin ? 3 + ((bedRandom() * 4) | 0) : 2 + ((bedRandom() * 3) | 0);
    return Array.from({ length: count }, () => [
      massive ? lerp(3.5, 8, bedRandom()) : thin ? lerp(0.9, 2.2, bedRandom()) : lerp(2.2, 4.5, bedRandom()),
      massive ? lerp(0.78, 1, bedRandom()) : thin ? lerp(0.12, 0.5, bedRandom()) : lerp(0.5, 0.88, bedRandom()),
      bedRandom(),
    ]);
  });
  const bandRandom = mulberry32(seed * 13 + 977);
  const bandProfile = layColumn(from, to, () => [[lerp(bandThickness[0], bandThickness[1], bandRandom()), bandRandom(), bandRandom()]]);
  const at = column => height => column.index[clamp(((height - from) / STEP) | 0, 0, column.index.length - 1)];
  const bedAt = at(bedProfile),
    bandAt = at(bandProfile);

  /**
   * The layers as RGBA bytes evenly spaced over `bedRange`, for a one-row texture read by the bedding height. Its mipmaps give
   * the mean of beds finer than a pixel.
   * @param {number} [width=2048] Samples from the lowest height to the highest.
   * @returns {{ data: Uint8Array, width: number, range: [number, number] }} Red is the bed's tint, green its hardness, blue how the
   *   rock leans (0 a wall, 0.5 the face's own slope, 1 a ledge), alpha the bench on top of a band (0 on its wall, 1 on its bench).
   */
  function column(width = 2048) {
    const data = new Uint8Array(width * 4);
    for (let i = 0; i < width; i++) {
      const height = lerp(from, to, (i + 0.5) / width),
        bed = bedAt(height),
        band = bandAt(height),
        hard = bedProfile.hard[bed],
        up = 1 - (bedProfile.top[bed] - height) / bedProfile.thick[bed],
        ledge = 1 - lerp(0.35, 0.22, hard), // the share of a bed that is its face; a soft one is worn back further
        lean = up < ledge ? lerp(0.42, 0.12, hard) : lerp(0.75, 1, hard),
        alongBand = 1 - (bandProfile.top[band] - height) / bandProfile.thick[band],
        wall = lerp(0.55, 0.8, bandProfile.hard[band]);
      data[i * 4] = Math.round(255 * lerp(bedProfile.tint[bed], bandProfile.tint[band], 0.35));
      data[i * 4 + 1] = Math.round(255 * hard);
      data[i * 4 + 2] = Math.round(255 * lean);
      data[i * 4 + 3] = Math.round(255 * sstep(wall - 0.06, wall + 0.12, alongBand));
    }
    return { data, width, range: [from, to] };
  }
  return { bedAt, bandAt, bedProfile, bandProfile, column };
}
