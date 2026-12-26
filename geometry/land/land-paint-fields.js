/**
 * The colours of a land's worked ground, laid over the plain's: each parcel by its use with a cast of its own, and the canals
 * between the parcels. A part of `land-painter.js`, for the ground of a dry land and of a green one alike; the ground's shader and the
 * crops that stand on it take the same uses.
 *
 * ```js
 * import { createFieldPaint } from 'roamwright/geometry/land/land-paint-fields.js';
 *
 * const { paint, crop } = createFieldPaint({ field: { use: 'ripe', tone: 0.5, canal: 0, net: 0 }, canalTone: [86, 96, 62] }),
 *   ground = [182, 154, 116];
 * paint(ground, 1); // now the gold of ripe grain; crop() says how thick it stands
 * ```
 *
 * @level part
 * @need the colours of crops, stubble, gardens and groves for the ground and for what grows on it
 * @module
 */

/**
 * What each use of a parcel (`irrigated-fields.js`) looks like: `tone`, sRGB bytes, and `cover`, how much of the ground's tussocks
 * its crop stands as.
 */
export const FIELD_USES = Object.freeze({
  crop: Object.freeze({ tone: Object.freeze([122, 128, 82]), cover: 0.5 }), // barley or wheat, green under the dust
  ripe: Object.freeze({ tone: Object.freeze([184, 164, 112]), cover: 0.45 }), // grain gone gold
  tilled: Object.freeze({ tone: Object.freeze([134, 112, 88]), cover: 0 }), // ploughed and watered: dark, damp earth
  garden: Object.freeze({ tone: Object.freeze([128, 124, 88]), cover: 0.35 }), // beds of beans, onions and melons between paths
  grove: Object.freeze({ tone: Object.freeze([112, 106, 72]), cover: 0.6 }), // the shaded, littered ground under date palms
  stubble: Object.freeze({ tone: Object.freeze([182, 162, 122]), cover: 0.15 }), // reaped
});

/** How a worked field differs from the plain round it. */
export const FIELD_PAINT = Object.freeze({
  /** How far a parcel's own cast moves its use's colour, each channel, */
  cast: 12,
  /** how far a worked parcel's colour stands over the plain's, */
  over: 0.72,
  /** and a canal's over its parcel's. */
  canal: 0.5,
});

/**
 * Takes a colour a share of the way to another.
 * @param {number[]} out - The colour, changed in place.
 * @param {readonly number[]} tone - The other.
 * @param {number} share - How far, 0 to 1.
 */
export function mixTone(out, tone, share) {
  out[0] += (tone[0] - out[0]) * share;
  out[1] += (tone[1] - out[1]) * share;
  out[2] += (tone[2] - out[2]) * share;
}

/**
 * Makes the painter of worked ground.
 * @param {object} options
 * @param {{ use: string, tone: number, canal: number, net: number }} options.field - What the land's fields say of the parcel under a place (`createIrrigatedFields`' `field`).
 * @param {Record<string, { tone: readonly number[], cover: number }>} [options.uses=FIELD_USES] - What each use looks like.
 * @param {readonly number[]} options.canalTone - A canal's water under its weed, and its verge.
 * @param {Partial<typeof FIELD_PAINT>} [options.shape] - Changes to {@link FIELD_PAINT}.
 * @returns {{ paint: (rgb: number[], share: number) => void, crop: () => number }} `paint` lays the parcel's colour over `rgb`, `share`
 *   of the way, and its canals; `crop` says how much of the ground's tussocks its crop stands as.
 */
export function createFieldPaint({ field, uses = FIELD_USES, canalTone, shape = {} }) {
  const { cast: CAST, over: OVER, canal: CANAL } = { ...FIELD_PAINT, ...shape },
    own = [0, 0, 0];
  function paint(rgb, share) {
    const { tone } = uses[field.use],
      cast = (field.tone - 0.5) * 2 * CAST;
    for (let c = 0; c < 3; c++) own[c] = tone[c] + cast;
    mixTone(rgb, own, share * OVER);
    mixTone(rgb, canalTone, field.net * field.canal * CANAL);
  }
  return { paint, crop: () => uses[field.use].cover };
}
