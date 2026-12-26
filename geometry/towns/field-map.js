/**
 * The map of a farmed land as the ground's shader reads it, a few bytes to a square: what grows there, where a path runs.
 *
 * ```js
 * const map = new Uint8Array(4 * 64 * 64);
 * softenFieldCoverage(map, 64, 64); // the fields' edges no longer step from square to square
 * ```
 *
 * @level part
 * @need what grows on each square of a wide farmland, in a byte or two
 * @module
 */

/**
 * Soften one coverage channel of a row-major RGBA byte field map in place.
 * Interior texels take the lesser of their coverage and their original 3 × 3 mean.
 * The outermost texels retain their values.
 *
 * @param {Uint8Array | Uint8ClampedArray} rgba The map; changed.
 * @param {number} width Texels to a row.
 * @param {number} height Rows.
 * @param {object} [options]
 * @param {number} [options.coverageChannel=3] Which channel holds the coverage.
 */
export function softenFieldCoverage(rgba, width, height, { coverageChannel = 3 } = {}) {
  const coverage = new Uint8Array(width * height);
  for (let i = 0; i < coverage.length; i++) coverage[i] = rgba[i * 4 + coverageChannel];
  for (let row = 1; row < height - 1; row++) {
    for (let column = 1; column < width - 1; column++) {
      const index = row * width + column;
      if (!coverage[index]) continue;
      let sum = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += coverage[index + dy * width + dx];
      rgba[index * 4 + coverageChannel] = Math.min(coverage[index], sum / 9);
    }
  }
}

/**
 * Extend selected field channels one texel beyond the coverage mask for linear
 * filtering. Both maps are row-major RGBA bytes. By default, copies the covered
 * neighbour's first two field channels (`[0, 1]`) and all four companion channels
 * (`[0, 1, 2, 3]`), leaving the coverage channel intact so newly filled texels
 * cannot propagate into the next row. Neighbours are tried left, right, above
 * and below. The perimeter is untouched.
 *
 * @param {Uint8Array | Uint8ClampedArray} rgba The map; changed.
 * @param {Uint8Array | Uint8ClampedArray} attributes Its companion; changed.
 * @param {number} width Texels to a row.
 * @param {number} height Rows.
 * @param {object} [options]
 * @param {number} [options.coverageChannel] Which channel holds the coverage.
 * @param {number[]} [options.fieldChannels] Which channels of the map are copied.
 * @param {number[]} [options.attributeChannels] And which of the companion.
 */
export function extendFieldBorders(
  rgba,
  attributes,
  width,
  height,
  { coverageChannel = 3, fieldChannels = [0, 1], attributeChannels = [0, 1, 2, 3] } = {},
) {
  const stride = width * 4;
  const offsets = [-4, 4, -stride, stride];
  for (let row = 1; row < height - 1; row++) {
    for (let column = 1; column < width - 1; column++) {
      const target = row * stride + column * 4;
      if (rgba[target + coverageChannel]) continue;
      for (const offset of offsets) {
        const source = target + offset;
        if (!rgba[source + coverageChannel]) continue;
        for (let i = 0; i < fieldChannels.length; i++) {
          const channel = fieldChannels[i];
          rgba[target + channel] = rgba[source + channel];
        }
        if (attributes) {
          for (let i = 0; i < attributeChannels.length; i++) {
            const channel = attributeChannels[i];
            attributes[target + channel] = attributes[source + channel];
          }
        }
        break;
      }
    }
  }
}

/**
 * Bit layout of the compact 1-byte-per-texel farmland map produced by {@link packFieldBits}.
 */
export const FIELD_BITS = Object.freeze({
  /** Farm track bit (wheel-rut strength above threshold). */
  track: 1,
  /** Standing crop bit (coverage above threshold). */
  crop: 2,
  /** Worked-season bit (lot work byte above threshold). */
  worked: 4,
  /** Bit shift of the quantized parcel use index (`0..6`). */
  useShift: 3,
});

/** Default sentinel distance in metres where no trail or dry wash is nearby. */
export const NO_PATH_DISTANCE = 99;

/**
 * Pack RGBA field and lot rasters into a single byte per texel holding track, crop, worked flags
 * and quantized parcel use so the full RGBA arrays can be released after startup.
 *
 * @param {object} fields - Field raster container `{ data, lots, width, height }`.
 * @param {Uint8Array | Uint8ClampedArray} fields.data - RGBA field raster.
 * @param {Uint8Array | Uint8ClampedArray} fields.lots - RGBA lot-work raster.
 * @param {number} fields.width - Raster width in texels.
 * @param {number} fields.height - Raster height in texels.
 * @param {object} [options]
 * @param {number} [options.trackThreshold=45] - Blue-channel threshold for farm tracks.
 * @param {number} [options.cropThreshold=100] - Alpha-channel threshold for standing crops.
 * @param {number} [options.workedThreshold=127] - Lot blue-channel threshold for worked parcels.
 * @param {number} [options.useStep=42] - Quantization divisor for the green parcel-use byte.
 * @returns {Uint8Array}
 */
export function packFieldBits(fields, options = {}) {
  const { data, lots, width, height } = fields;
  const trackThreshold = options.trackThreshold ?? 45;
  const cropThreshold = options.cropThreshold ?? 100;
  const workedThreshold = options.workedThreshold ?? 127;
  const useStep = options.useStep ?? 42;
  const count = width * height;
  const bits = new Uint8Array(count);
  for (let p = 0; p < count; p++) {
    const k = p * 4;
    bits[p] =
      (data[k + 2] > trackThreshold ? FIELD_BITS.track : 0) |
      (data[k + 3] > cropThreshold ? FIELD_BITS.crop : 0) |
      (lots[k + 2] > workedThreshold ? FIELD_BITS.worked : 0) |
      (Math.round(data[k + 1] / useStep) << FIELD_BITS.useShift);
  }
  return bits;
}

/**
 * Crop full-map plain cover, trail-distance and wash-distance grids down to the tight bounding box
 * of active cells so large empty areas cost no memory.
 *
 * @param {object} options
 * @param {number} options.stride - Grid width and height in cells.
 * @param {Uint8Array | Uint8ClampedArray} options.cover - Interleaved 2-channel plain cover grid (channel 0 is bunch grass).
 * @param {Float32Array} options.track - Distance to nearest herd trail per cell in metres.
 * @param {Float32Array} options.wash - Distance to nearest dry wash per cell in metres.
 * @param {number} [options.noPath=NO_PATH_DISTANCE] - Sentinel distance for cells with no nearby path.
 * @returns {{ i0: number, j0: number, w: number, h: number, bunch: Uint8Array, track: Float32Array, wash: Float32Array }}
 */
export function packSparsePlain({ stride, cover, track, wash, noPath = NO_PATH_DISTANCE }) {
  let firstColumn = stride;
  let lastColumn = -1;
  let firstRow = stride;
  let lastRow = -1;
  for (let j = 0; j < stride; j++) {
    for (let i = 0; i < stride; i++) {
      const k = j * stride + i;
      if (!cover[k * 2] && track[k] === noPath && wash[k] === noPath) continue;
      firstColumn = Math.min(firstColumn, i);
      lastColumn = Math.max(lastColumn, i);
      firstRow = Math.min(firstRow, j);
      lastRow = Math.max(lastRow, j);
    }
  }
  const mapWidth = Math.max(0, lastColumn - firstColumn + 1);
  const mapDepth = Math.max(0, lastRow - firstRow + 1);
  const out = {
    i0: firstColumn,
    j0: firstRow,
    w: mapWidth,
    h: mapDepth,
    bunch: new Uint8Array(mapWidth * mapDepth),
    track: new Float32Array(mapWidth * mapDepth),
    wash: new Float32Array(mapWidth * mapDepth),
  };
  for (let j = 0; j < mapDepth; j++) {
    for (let i = 0; i < mapWidth; i++) {
      const k = (firstRow + j) * stride + firstColumn + i;
      const c = j * mapWidth + i;
      out.bunch[c] = cover[k * 2];
      out.track[c] = track[k];
      out.wash[c] = wash[k];
    }
  }
  return out;
}

/**
 * Create a compact runtime cache for grass placement queries over packed farmland bits and a
 * cropped sparse plain/trail/wash rectangle.
 *
 * @param {object} options
 * @param {number} options.stride - Terrain height-grid width in cells.
 * @param {(x: number, z: number) => number} options.fieldPixel - Maps world `(x, z)` to RGBA byte offset in the field map, or `< 0` outside.
 * @param {number} [options.noPath=NO_PATH_DISTANCE] - Sentinel distance returned outside the cropped plain rectangle.
 * @returns {{
 *   keep: (input: { fields: { data: Uint8Array | Uint8ClampedArray, lots: Uint8Array | Uint8ClampedArray, width: number, height: number }, cover: Uint8Array | Uint8ClampedArray, track: Float32Array, wash: Float32Array }) => void,
 *   fieldSpot: (x: number, z: number) => number,
 *   plainAt: (cellIndex: number, out: number[]) => number[],
 *   clear: () => void,
 * }}
 */
export function createFieldCoverCache({ stride, fieldPixel, noPath = NO_PATH_DISTANCE }) {
  let fieldBits = null;
  let plain = null;
  return {
    keep({ fields, cover, track, wash }) {
      fieldBits = packFieldBits(fields);
      plain = packSparsePlain({ stride, cover, track, wash, noPath });
    },
    fieldSpot(x, z) {
      const k = fieldPixel(x, z);
      return k < 0 || !fieldBits ? 0 : fieldBits[k >> 2];
    },
    plainAt(k, out) {
      if (!plain) {
        out[0] = 0;
        out[1] = out[2] = noPath;
        return out;
      }
      const i = (k % stride) - plain.i0;
      const j = ((k / stride) | 0) - plain.j0;
      if (i < 0 || j < 0 || i >= plain.w || j >= plain.h) {
        out[0] = 0;
        out[1] = out[2] = noPath;
      } else {
        const c = j * plain.w + i;
        out[0] = plain.bunch[c];
        out[1] = plain.track[c];
        out[2] = plain.wash[c];
      }
      return out;
    },
    clear() {
      fieldBits = null;
      plain = null;
    },
  };
}
