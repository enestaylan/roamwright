/**
 * The picture of a soft round light: white, and clearer from its middle out to its edge. For a pool of lamplight on the ground, a glow in the air,
 * or whatever else is brightest in the middle.
 *
 * ```js
 * import { createLightPoolTexture } from 'roamwright/rendering/light/light-pool-texture.js';
 *
 * const map = createLightPoolTexture({ size: 128, falloff: [[0, 1], [0.3, 0.2], [1, 0]] });
 * ```
 *
 * @level matter
 * @need the texture of a soft round light
 * @module
 */
import { falloffAt, pixelTexture } from '../gpu/textures.js';

/** How wide it is in pixels, and how its light falls off, unless told: `[share of the way out, share of its light]`. */
export const SOFT_ROUND = Object.freeze({
  size: 64,
  falloff: Object.freeze([Object.freeze([0, 1]), Object.freeze([0.35, 0.42]), Object.freeze([1, 0])]),
});

/**
 * Create a radial white alpha-falloff texture for additive ground light pools.
 *
 * @param {object} [options]
 * @param {number} [options.size=64] - Texture width and height in pixels.
 * @param {readonly (readonly [number, number])[]} [options.falloff=SOFT_ROUND.falloff] - Radial `[t, alpha]` control stops.
 * @returns {import('three').CanvasTexture}
 */
export function createLightPoolTexture({ size = SOFT_ROUND.size, falloff = SOFT_ROUND.falloff } = {}) {
  return pixelTexture(
    size,
    (u, v, out) => {
      out[0] = out[1] = out[2] = 255;
      out[3] = 255 * falloffAt(falloff, (Math.hypot(u - 0.5, v - 0.5) * size - 1) / (size / 2 - 2));
    },
    { clamp: true },
  );
}
