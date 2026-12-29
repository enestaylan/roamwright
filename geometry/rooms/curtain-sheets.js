/**
 * Pure geometry array builders for concentric cylindrical dust curtains and atmospheric veil sheets.
 * Worker-safe (no Three.js or DOM imports).
 *
 * ```js
 * const { position, index } = dustCurtainArrays();
 * ```
 *
 * @level part
 * @need a wall of dust or mist that stands round a place
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';

/** Default cylindrical curtain geometry dimensions in metres. */
export const DUST_CURTAIN_SHAPE = Object.freeze({
  rings: Object.freeze([46, 64]),
  height: 95,
  sink: 4,
  flare: 0.25,
  around: 72,
  up: 12,
  uvSpan: 30,
});

/**
 * Build indexed vertex arrays (`position`, `uv`, `index`) for one or more concentric flaring
 * cylindrical curtain sheets centred on the Y axis.
 *
 * @param {object} [options]
 * @param {readonly number[]} [options.rings=DUST_CURTAIN_SHAPE.rings] - Ring base radii in metres.
 * @param {number} [options.height=DUST_CURTAIN_SHAPE.height] - Curtain height in metres.
 * @param {number} [options.sink=DUST_CURTAIN_SHAPE.sink] - Base burial depth below `y = 0` in metres.
 * @param {number} [options.flare=DUST_CURTAIN_SHAPE.flare] - Fractional outward radial flare at the top.
 * @param {number} [options.around=DUST_CURTAIN_SHAPE.around] - Circumferential segment count.
 * @param {number} [options.up=DUST_CURTAIN_SHAPE.up] - Vertical segment count.
 * @param {number} [options.uvSpan=DUST_CURTAIN_SHAPE.uvSpan] - Arc length in metres per unit horizontal UV.
 * @returns {{ position: Float32Array, uv: Float32Array, index: Uint16Array | Uint32Array }}
 */
export function dustCurtainArrays({
  rings = DUST_CURTAIN_SHAPE.rings,
  height = DUST_CURTAIN_SHAPE.height,
  sink = DUST_CURTAIN_SHAPE.sink,
  flare = DUST_CURTAIN_SHAPE.flare,
  around = DUST_CURTAIN_SHAPE.around,
  up = DUST_CURTAIN_SHAPE.up,
  uvSpan = DUST_CURTAIN_SHAPE.uvSpan,
} = {}) {
  const pos = [];
  const spans = [];
  const idx = [];
  for (const r of rings) {
    const base = pos.length / 3;
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * TAU;
      for (let j = 0; j <= up; j++) {
        const v = j / up;
        pos.push(Math.cos(a) * r * (1 + flare * v), v * height - sink, Math.sin(a) * r * (1 + flare * v));
        spans.push((a * r) / uvSpan, v);
        if (i && j) {
          const k = base + i * (up + 1) + j;
          idx.push(k - up - 2, k - 1, k, k - up - 2, k, k - up - 1);
        }
      }
    }
  }
  const vertexCount = pos.length / 3;
  return {
    position: new Float32Array(pos),
    uv: new Float32Array(spans),
    index: vertexCount > 65535 ? new Uint32Array(idx) : new Uint16Array(idx),
  };
}
