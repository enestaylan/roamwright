/**
 * Stepped sedimentary cliff walls wrapping flat-topped mesas: stacked rock beds broken into
 * vertical buttresses and clefts along geological joints, stepping back beneath dust-covered ledges; and, for a mesa
 * that the ground does not hold (one raised as a mesh of its own over a plain), its flat cap.
 * Pure geometry builder, worker-safe.
 *
 * ```js
 * const mesa = { x: 0, z: 0, r: 60 },
 *   cap = buildMesaCap(mesa, 40); // a builder of its own, 40 m up
 * ```
 *
 * @level part
 * @need a table mountain in layers of stone, with its flat top
 * @module
 */

import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { GB } from '../builder/builder.js';
import { defaultValueNoise } from '../builder/defaults.js';
import { C } from '../builder/primitives.js';
import { flatQuad, jointed } from './strata-rocks.js';

/**
 * Default bedding fractions, horizontal vertex spacing (metres) and weathered sandstone sRGB tones
 * for mesa cliff walls built by {@link buildMesaCliff}.
 */
export const MESA_CLIFF = Object.freeze({
  /** Fractional wall heights where each rock bed ends, bottom to top. */
  bedTops: Object.freeze([0.3, 0.41, 0.7, 0.82, 1]),
  /** The most the rim is worn down, as a share of the wall's height. */
  wornRim: 0.16,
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
  const vnoise = options.noise ?? defaultValueNoise();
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
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const foot = mesaEdge(mesa, angle, cliffFoot + 0.1);
    const brow = mesaEdge(mesa, angle, cliffFoot + 0.03);
    const cap = mesaEdge(mesa, angle, cliffBrow - 0.05);
    columns.push({
      c: cos,
      s: sin,
      foot,
      brow,
      cap,
      low: ground(mesa.x + cos * (foot + 2), mesa.z + sin * (foot + 2)) - 1.5,
      high: ground(mesa.x + cos * cap, mesa.z + sin * cap) + 0.12,
    });
  }
  // How high up the wall bed k ends at a column: the beds are thick and thin by turns along it, and the last of them, the rim, is
  // worn down here and there, never over the cap.
  const bedTop = (i, k) => {
    const col = columns[i % round];
    const x = mesa.x + col.c * col.foot;
    const z = mesa.z + col.s * col.foot;
    if (k === beds - 1) return bedTops[k] - cfg.wornRim * vnoise(x * 0.09, z * 0.09, 885) ** 2;
    const thinnest = 0.4 * Math.min(bedTops[k] - (bedTops[k - 1] ?? 0), bedTops[k + 1] - bedTops[k]);
    return bedTops[k] + thinnest * (2 * vnoise(x * 0.034 + 3.7 * k, z * 0.034, 884) - 1);
  };
  const point = (i, k, top) => {
    const col = columns[i % round];
    const x = mesa.x + col.c * col.foot;
    const z = mesa.z + col.s * col.foot;
    // Buttresses share noise across beds so vertical ribs and clefts run up the whole cliff.
    const buttress = 3.4 * (jointed(vnoise(x * 0.075, z * 0.075, 881), 5) - 0.25);
    const broken = 1.1 * (jointed(vnoise(x * 0.17 + k * 7.1, z * 0.17, 882), 3) - 0.3);
    const r = lerp(col.foot, col.brow, k / (beds - 1)) + buttress + broken - 0.3 * top;
    const up = top ? bedTop(i, k) : k ? bedTop(i, k - 1) : 0;
    return [mesa.x + col.c * r, lerp(col.low, col.high, up), mesa.z + col.s * r];
  };
  const ledge = C(cfg.ledgeTone);
  for (let k = 0; k < beds; k++) {
    const tone = C(bedTones[k]);
    const dark = tone.map(v => v * 0.78);
    const head = k < beds - 1 ? ledge : tone;
    for (let i = 0; i < round; i++) {
      const lowA = point(i, k, 0);
      const lowB = point(i + 1, k, 0);
      const highB = point(i + 1, k, 1);
      const highA = point(i, k, 1);
      const shade = 0.82 + 0.36 * vnoise(lowA[0] * 0.21, lowA[2] * 0.21 + k, 883);
      const high = tone.map(v => v * shade);
      const low = dark.map(v => v * shade);
      flatQuad(builder, lowB, lowA, highA, highB, low, high);
      const col = columns[i];
      const next = columns[(i + 1) % round];
      const e = k < beds - 1 ? point(i, k + 1, 0) : [mesa.x + col.c * col.cap, col.high, mesa.z + col.s * col.cap];
      const f = k < beds - 1 ? point(i + 1, k + 1, 0) : [mesa.x + next.c * next.cap, next.high, mesa.z + next.s * next.cap];
      flatQuad(builder, highB, highA, e, f, head, head);
    }
  }
  return builder;
}

/**
 * Default shape of a mesa's flat cap built by {@link buildMesaCap}: how many rings it is laid in, how much its level wanders,
 * and its weathered sRGB tones.
 */
export const MESA_CAP = Object.freeze({
  /** Rings of the cap from its middle to its rim, so its mottling and the light across it are not one fan of long slivers. */
  rings: 4,
  /** Metres the cap's surface rises and falls about its level, rolling with the noise. */
  relief: 0.35,
  /** sRGB hex tone of the cap's bare rock and of its drifted dust, mottled between. */
  rockTone: 0x9c7656,
  dustTone: 0xb08c68,
});

/**
 * Build the flat top of a mesa standing as its own mesh: rings from its middle out to its cap's rim, at `level` (the same
 * `high` its {@link buildMesaCliff} wall rises to when its ground sampler gives `level` inside the cap), mottled between rock and
 * drifted dust. With a cliff from {@link buildMesaCliff} it closes a mesa raised over ground that has none.
 *
 * @param {{ x: number, z: number, r: number }} mesa - Mesa centre `(x, z)` and nominal radius `r` in metres.
 * @param {number} level - Height of the cap in metres; its rim meets the cliff's top ledge at `level + 0.12`.
 * @param {object} [options]
 * @param {(mesa: object, angle: number, fraction: number) => number} [options.mesaEdge] - Radial outline distance, as for the cliff.
 * @param {number} [options.cliffBrow=MESA_CLIFF.cliffBrow] - Brow fraction the cliff was built with: the cap ends where its top
 *   ledge does.
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Value noise in `[0, 1)`.
 * @param {typeof GB} [options.Builder=GB] - Geometry builder class.
 * @param {Partial<typeof MESA_CAP>} [options.shape] - Overrides to {@link MESA_CAP}.
 * @returns {GB} Populated geometry builder containing the cap.
 */
export function buildMesaCap(mesa, level, options = {}) {
  const cfg = options.shape ? { ...MESA_CAP, ...options.shape } : MESA_CAP;
  const vnoise = options.noise ?? defaultValueNoise();
  const Builder = options.Builder ?? GB;
  const cliffBrow = options.cliffBrow ?? MESA_CLIFF.cliffBrow;
  const mesaEdge = options.mesaEdge ?? ((m, _angle, fraction) => m.r * fraction);
  const rock = C(cfg.rockTone);
  const dust = C(cfg.dustTone);
  const round = Math.round(clamp((TAU * mesa.r) / MESA_CLIFF.step, 72, 280));
  const rim = [];
  for (let i = 0; i < round; i++) {
    const angle = (i / round) * TAU;
    rim.push([Math.cos(angle), Math.sin(angle), mesaEdge(mesa, angle, cliffBrow - 0.05)]);
  }
  // The rim sits where the cliff's top ledge ends; the rings inside it roll gently, and come back to the rim's level there.
  const point = (i, ring) => {
    const [c, s, edge] = rim[i % round];
    const share = ring / cfg.rings;
    const x = mesa.x + c * edge * share;
    const z = mesa.z + s * edge * share;
    const roll = ring < cfg.rings ? cfg.relief * (2 * vnoise(x * 0.06, z * 0.06, 891) - 1) * Math.sin(share * Math.PI) : 0;
    return [x, level + 0.12 + roll, z];
  };
  const tone = p => {
    const t = vnoise(p[0] * 0.09, p[2] * 0.09, 892);
    return rock.map((v, k) => lerp(v, dust[k], t));
  };
  const builder = new Builder();
  for (let ring = 0; ring < cfg.rings; ring++)
    for (let i = 0; i < round; i++) {
      const a = point(i, ring);
      const b = point(i + 1, ring);
      const c = point(i + 1, ring + 1);
      const d = point(i, ring + 1);
      upTriangle(builder, a, d, c, tone(a), tone(d), tone(c));
      if (ring) upTriangle(builder, a, c, b, tone(a), tone(c), tone(b));
    }
  return builder;
}

// One triangle of a cap, its corners in any order, wound and lit to face up (the cap is never seen from below).
function upTriangle(builder, cornerA, cornerB, cornerC, toneA, toneB, toneC) {
  const ux = cornerB[0] - cornerA[0],
    uy = cornerB[1] - cornerA[1],
    uz = cornerB[2] - cornerA[2],
    vx = cornerC[0] - cornerA[0],
    vy = cornerC[1] - cornerA[1],
    vz = cornerC[2] - cornerA[2];
  const nx = uy * vz - uz * vy,
    ny = uz * vx - ux * vz,
    nz = ux * vy - uy * vx,
    sign = (ny < 0 ? -1 : 1) / (Math.hypot(nx, ny, nz) || 1),
    flip = ny < 0,
    corners = flip ? [cornerA, cornerC, cornerB] : [cornerA, cornerB, cornerC],
    tones = flip ? [toneA, toneC, toneB] : [toneA, toneB, toneC];
  for (let k = 0; k < 3; k++) builder.raw(corners[k][0], corners[k][1], corners[k][2], nx * sign, ny * sign, nz * sign, ...tones[k]);
}
