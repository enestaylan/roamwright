/**
 * Pure geometry array builders for concentric cylindrical dust curtains and atmospheric veil sheets.
 * Worker-safe (no Three.js or DOM imports).
 * @module
 */

import { TAU } from '../math/scalar.js';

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
  const st = [];
  const idx = [];
  for (const r of rings) {
    const base = pos.length / 3;
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * TAU;
      for (let j = 0; j <= up; j++) {
        const v = j / up;
        pos.push(Math.cos(a) * r * (1 + flare * v), v * height - sink, Math.sin(a) * r * (1 + flare * v));
        st.push((a * r) / uvSpan, v);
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
    uv: new Float32Array(st),
    index: vertexCount > 65535 ? new Uint32Array(idx) : new Uint16Array(idx),
  };
}

/**
 * Build one indexed sheet for slender falls that spring from separate ledges.
 * Each ribbon spreads slightly as it drops. An optional rock-height sampler
 * keeps its edges outside projecting shelves.
 * @param {{lip:number[],toe:number[],width:number}[]} streams - XYZ at both ends and lip width in metres.
 * @param {(x:number,z:number)=>number} [ground] - Minimum visible elevation, in the same local frame as the streams.
 * @returns {{position:Float32Array,uv:Float32Array,index:Uint16Array|Uint32Array}}
 */
export function cascadeArrays(streams, ground = () => -Infinity) {
  const position = [],
    uv = [],
    index = [];
  for (const { lip, toe, width } of streams) {
    const dx = toe[0] - lip[0],
      dz = toe[2] - lip[2],
      run = Math.hypot(dx, dz);
    const drop = lip[1] - toe[1],
      steps = Math.max(4, Math.ceil(run / 2)),
      base = position.length / 3;
    const nx = run ? -dz / run : 1,
      nz = run ? dx / run : 0;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        half = width * (0.5 + 0.23 * t);
      for (let side = 0; side < 2; side++) {
        const offset = (2 * side - 1) * half,
          x = lip[0] + dx * t + nx * offset,
          z = lip[2] + dz * t + nz * offset;
        const y = Math.max(ground(x, z), lip[1] - drop * t * t);
        position.push(x, y, z);
        uv.push(side, (y - toe[1]) / Math.max(2, width * 2));
      }
      const k = base + 2 * i;
      if (i) index.push(k - 2, k, k - 1, k - 1, k, k + 1);
    }
  }
  return {
    position: new Float32Array(position),
    uv: new Float32Array(uv),
    index: position.length / 3 > 65535 ? new Uint32Array(index) : new Uint16Array(index),
  };
}
