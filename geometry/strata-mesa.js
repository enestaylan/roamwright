/**
 * Stepped sedimentary cliff walls wrapping flat-topped mesas: stacked rock beds broken into
 * vertical buttresses and clefts along geological joints, stepping back beneath dust-covered ledges.
 * Pure geometry builder, worker-safe.
 * @module
 */

import { createNoise } from '../math/noise.js';
import { TAU, clamp, lerp } from '../math/scalar.js';
import { GB } from './builder.js';
import { C } from './primitives.js';
import { flatQuad, jointed } from './strata-rocks.js';

let fallbackNoise = null;
const defaultNoise = () => (fallbackNoise ??= createNoise().vnoise);

/**
 * Default bedding fractions, horizontal vertex spacing (metres) and weathered sandstone sRGB tones
 * for mesa cliff walls built by {@link buildMesaCliff}.
 */
export const MESA_CLIFF = Object.freeze({
  /** Fractional wall heights where each rock bed ends, bottom to top. */
  bedTops: Object.freeze([0.3, 0.41, 0.7, 0.82, 1]),
  /** Target horizontal spacing between perimeter cliff vertices in metres. */
  step: 2.3,
  /** sRGB hex base tone for each rock bed, bottom to top. */
  bedTones: Object.freeze([0x8f6548, 0xa57856, 0x86593f, 0xae825e, 0x94694a]),
  /** sRGB hex dust-ledge tone between consecutive beds. */
  ledgeTone: 0xa98462,
  /** Radial foot fraction passed to `mesaEdge` when sampling the cliff plinth. */
  cliffFoot: 1.0,
  /** Radial brow fraction passed to `mesaEdge` when sampling the cap rim. */
  cliffBrow: 0.72,
});

/**
 * Build the stepped, jointed sedimentary cliff wall around a flat-topped mesa resting on `ground`.
 *
 * @param {{ x: number, z: number, r: number }} mesa - Mesa centre `(x, z)` and nominal radius `r` in metres.
 * @param {(x: number, z: number) => number} [ground] - Terrain height sampler `(x, z) => y` in metres.
 * @param {object} [options]
 * @param {(mesa: object, angle: number, fraction: number) => number} [options.mesaEdge] - Radial outline distance at `angle` (radians) and `fraction`.
 * @param {number} [options.cliffFoot=MESA_CLIFF.cliffFoot] - Foot fraction forwarded to `mesaEdge`.
 * @param {number} [options.cliffBrow=MESA_CLIFF.cliffBrow] - Brow fraction forwarded to `mesaEdge`.
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Value noise in `[0, 1)`.
 * @param {typeof GB} [options.Builder=GB] - Geometry builder class.
 * @param {Partial<typeof MESA_CLIFF>} [options.shape] - Overrides to {@link MESA_CLIFF}.
 * @returns {GB} Populated geometry builder containing the cliff wall and ledges.
 */
export function buildMesaCliff(mesa, ground = () => 0, options = {}) {
  const cfg = options.shape ? { ...MESA_CLIFF, ...options.shape } : MESA_CLIFF;
  const vnoise = options.noise ?? defaultNoise();
  const Builder = options.Builder ?? GB;
  const cliffFoot = options.cliffFoot ?? cfg.cliffFoot;
  const cliffBrow = options.cliffBrow ?? cfg.cliffBrow;
  const mesaEdge = options.mesaEdge ?? ((m, _angle, fraction) => m.r * fraction);
  const bedTops = cfg.bedTops;
  const bedTones = cfg.bedTones;
  const beds = bedTops.length;

  const builder = new Builder();
  const round = Math.round(clamp((TAU * mesa.r) / cfg.step, 72, 280));
  const columns = [];
  for (let i = 0; i < round; i++) {
    const angle = (i / round) * TAU;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const foot = mesaEdge(mesa, angle, cliffFoot + 0.1);
    const brow = mesaEdge(mesa, angle, cliffFoot + 0.03);
    const cap = mesaEdge(mesa, angle, cliffBrow - 0.05);
    columns.push({
      c,
      s,
      foot,
      brow,
      cap,
      low: ground(mesa.x + c * (foot + 2), mesa.z + s * (foot + 2)) - 1.5,
      high: ground(mesa.x + c * cap, mesa.z + s * cap) + 0.12,
    });
  }
  const point = (i, k, top) => {
    const col = columns[i % round];
    const x = mesa.x + col.c * col.foot;
    const z = mesa.z + col.s * col.foot;
    // Buttresses share noise across beds so vertical ribs and clefts run up the whole cliff.
    const buttress = 3.4 * (jointed(vnoise(x * 0.075, z * 0.075, 881), 5) - 0.25);
    const broken = 1.1 * (jointed(vnoise(x * 0.17 + k * 7.1, z * 0.17, 882), 3) - 0.3);
    const r = lerp(col.foot, col.brow, k / (beds - 1)) + buttress + broken - 0.3 * top;
    const up = top ? bedTops[k] : k ? bedTops[k - 1] : 0;
    return [mesa.x + col.c * r, lerp(col.low, col.high, up), mesa.z + col.s * r];
  };
  const ledge = C(cfg.ledgeTone);
  for (let k = 0; k < beds; k++) {
    const tone = C(bedTones[k]);
    const dark = tone.map(v => v * 0.78);
    const head = k < beds - 1 ? ledge : tone;
    for (let i = 0; i < round; i++) {
      const a = point(i, k, 0);
      const b = point(i + 1, k, 0);
      const c = point(i + 1, k, 1);
      const d = point(i, k, 1);
      const shade = 0.82 + 0.36 * vnoise(a[0] * 0.21, a[2] * 0.21 + k, 883);
      const high = tone.map(v => v * shade);
      const low = dark.map(v => v * shade);
      flatQuad(builder, b, a, d, c, low, high);
      const col = columns[i];
      const next = columns[(i + 1) % round];
      const e = k < beds - 1 ? point(i, k + 1, 0) : [mesa.x + col.c * col.cap, col.high, mesa.z + col.s * col.cap];
      const f = k < beds - 1 ? point(i + 1, k + 1, 0) : [mesa.x + next.c * next.cap, next.high, mesa.z + next.s * next.cap];
      flatQuad(builder, c, d, e, f, head, head);
    }
  }
  return builder;
}
