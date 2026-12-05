/**
 * Terraced retaining-wall masonry body: coursed ashlar and repair-patched wall face, paved upper walk, stepped footing
 * and string courses, runoff stains, wall weeds, buttresses, drainage spouts, open parapets, street lamps, and square
 * pyramid-roofed end towers. Pairs with `fort-terrace-plan.js` and `fort-terrace-gates.js`. Worker-safe.
 * @module
 */

import { dim } from '../math/color.js';
import { createHash, pickR as defaultPick } from '../math/random.js';
import { lerp } from '../math/scalar.js';
import { C as defaultColor, TRS as defaultTransform } from './primitives.js';
import { kitDecal as defaultDecal } from './house-kit-marks.js';
import { sampleSurface } from './sampled-surface.js';
import { TERRACE_DEFAULTS } from './fort-terrace-plan.js';

const defaultHash2 = createHash(0);

// Course heights above the lowest point of a 4-bay stretch so bond courses run level even as the ground climbs.
const ROWS = [-1.3, 0, 0.8, 1.55, 2.3, 2.64, 3.4, 4.25, 5.1, 5.44, 6.3, 7.25, 8.2, 8.54, 9.5, 10.6, 11.8];
const COURSE = [2.3, 5.1, 8.2];
const BAY = 3; // metres of wall per bay; the face is built in stretches of four bays
const BUTTRESS_EVERY = 9.6; // spacing between buttresses along high stretches, metres
const SPOUT_EVERY = 19.2; // spacing between drainage spouts, metres
const LAMP_EVERY = 22; // spacing between upper/lower wall lamps, metres
const PARAPET_BLOCK = 2.5; // parapet stone block length, metres
const DEFAULT_WEED_COLOURS = [0x4a5a2c, 0x5a6232, 0x3c4a26, 0x6a6a3a];
const DEFAULT_CAPER_COLOURS = [0x3f5a2a, 0x4e6a30, 0x5a6a38];

/**
 * Creates a terraced retaining-wall masonry body builder bound to a terrace frame helper, unit shapes, and styling hooks.
 * @param {object} options - Frame helpers, unit shapes, and callbacks.
 * @param {object} options.frame - Frame helper bundle from `createTerraceFrame`.
 * @param {object} options.shapes - Unit shapes (`{ prism, pyr }`).
 * @param {object} options.blob - Rounded organic lump geometry for foot weeds and hanging capers.
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {(x: number, y: number, seed: number) => number} [options.hash] - Deterministic 2D hash in `[0, 1)`.
 * @param {(rng: () => number, list: Array<any>) => any} [options.pick] - Seeded array element picker.
 * @param {Function} [options.decal] - Quad decal helper (`kitDecal`).
 * @param {number} [options.passageHalf=2.2] - Half-width of a gate passage in metres.
 * @param {number} [options.laneHi=4.6] - Width of the upper lane along the back of the terrace walk in metres.
 * @param {number[]} [options.shadow] - Linear RGB colour for spout mouths and arrow loops.
 * @param {number[]} [options.weedColours] - sRGB hex colours for foot weeds.
 * @param {number[]} [options.caperColours] - sRGB hex colours for hanging masonry foliage.
 * @returns {{
 *   tierLook: Function,
 *   repairPatch: Function,
 *   buildFace: Function,
 *   buildFooting: Function,
 *   buildButtresses: Function,
 *   buildSpouts: Function,
 *   buildParapet: Function,
 *   lightWall: Function,
 *   buildEndTowers: Function,
 *   buildWallBody: Function,
 * }}
 */
export function createTerraceWall({
  frame,
  shapes,
  blob,
  color = defaultColor,
  transform = defaultTransform,
  hash = defaultHash2,
  pick = defaultPick,
  decal = defaultDecal,
  passageHalf = TERRACE_DEFAULTS.passageHalf,
  laneHi = 4.6,
  shadow = TERRACE_DEFAULTS.shadow,
  weedColours = DEFAULT_WEED_COLOURS,
  caperColours = DEFAULT_CAPER_COLOURS,
}) {
  const { backX, faceX, frameAt, topY, wallAdd, wallAt, wallBox, wallCollider, wallDeck } = frame;
  const ashlar = color(0xcbbf9e);
  const rubble = color(0x8c877c);
  const paving = color(0x9b9384);

  function tierLook(tier, { stoneHex, roofHex }) {
    const { z0, z1 } = tier;
    const stone = color(stoneHex);
    const bays = Math.ceil((z1 - z0) / BAY);
    return {
      stone,
      cope: dim(stone, 1.14),
      plinth: dim(stone, 0.8),
      roof: color(roofHex),
      bays,
      bayLength: (z1 - z0) / bays,
      covered: (z, pad = 0.8) => tier.items.some(q => z > q.zA - pad && z < q.zB + pad),
    };
  }

  function repairPatch(i, c0, k) {
    const h = hash(c0 + k, i, 851);
    if (h > 0.24) return null;
    const r = hash(c0 + k, i, 853);
    const s = hash(c0 + k, i, 857);
    return {
      u0: k * 3 + (s < 0.5 ? 0 : 1),
      u1: k * 3 + (s < 0.5 ? 2 : 3) - (r < 0.3 ? 1 : 0),
      v0: 2 + ((r * 7) % 3 | 0),
      v1: 5 + ((s * 11) % 3 | 0),
      rubble: r < 0.35,
      tone: 0.94 + 0.12 * s,
    };
  }

  function buildFace(tier, { Y, SB }, look) {
    const { i, z0 } = tier;
    const { stone, bays, bayLength: dz } = look;
    for (let c0 = 0; c0 < bays; c0 += 4) {
      const c1 = Math.min(bays, c0 + 4);
      const zA = z0 + c0 * dz;
      const zB = z0 + c1 * dz;
      const nu = c1 - c0;
      let foot = 1e9;
      for (let q = 0; q <= nu; q++) foot = Math.min(foot, Y(faceX(i, zA + q * dz) - 0.5, zA + q * dz));
      SB.stone.tv = foot;
      const columns = nu * 3;
      const rows = ROWS.length;
      const faceAt = (u, v) => {
        const z = lerp(zA, zB, u);
        const a = faceX(i, z);
        const t = topY(Y, i, z);
        const j = Math.round(v * rows);
        const f = Y(a - 0.5, z) - 1.3;
        return [a, j === rows ? t : j === 0 ? f : Math.max(f, Math.min(t, foot + ROWS[j])), z];
      };
      const patches = Array.from({ length: nu }, (_, k) => repairPatch(i, c0, k));
      sampleSurface(
        SB.stone,
        columns,
        rows,
        faceAt,
        (u, v) => {
          const iu = Math.floor(u * columns);
          const jv = Math.floor(v * rows);
          const z = lerp(zA, zB, u);
          const up = ROWS[jv] + (ROWS[jv + 1] ?? ROWS[jv]);
          const hi = topY(Y, i, z) - foot;
          const n = hash(c0 * 3 + iu, jv, 811 + i);
          const p = patches[Math.floor(iu / 3)];
          if (p && iu >= p.u0 && iu < p.u1 && jv >= p.v0 && jv < p.v1 && ROWS[jv + 1] < hi - 2)
            return p.rubble ? dim(rubble, 0.82 + 0.3 * n) : dim(ashlar, p.tone * (0.95 + 0.1 * n));
          if (COURSE.includes(ROWS[jv]) && up / 2 < hi - 2) return dim(stone, 0.62 + 0.08 * n);
          return dim(stone, 0.88 + 0.2 * n);
        },
        { flip: true },
      );
      SB.stone.tv = foot - 20;
      sampleSurface(
        SB.stone,
        nu,
        2,
        (u, v) => {
          const z = lerp(zA, zB, u);
          return [lerp(faceX(i, z), backX(i, z) + 0.15, v), topY(Y, i, z), z];
        },
        (u, v) => dim(paving, 0.9 + 0.16 * hash(c0 + ((u * nu) | 0), (v * 2) | 0, 821 + i)),
        { flip: true },
      );
    }
  }

  function buildFooting(tier, { Y, SB }, look, rand, randIn) {
    const { i, z0 } = tier;
    const { plinth, cope, bays, bayLength: dz, covered } = look;
    for (let q = 0; q < bays; q++) {
      const zm = z0 + (q + 0.5) * dz;
      const F = frameAt(i, zm);
      const yt = topY(Y, i, zm);
      const g = Y(F.x - 0.5, zm);
      const H = yt - g;
      SB.stone.tv = g;
      wallBox(SB.stone, F, -0.22, g - 0.6, 0, 0.6, 1.32, dz + 0.04, dim(plinth, 0.94 + 0.12 * rand()));
      if (H > 3) wallBox(SB.stone, F, -0.1, yt - 1.55, 0, 0.32, 0.24, dz + 0.04, cope);
      if (H > 2.5 && rand() < 0.45 && !covered(zm, 0)) {
        const w = randIn(1.2, 3.2);
        const h = (H - 1.8) * randIn(0.35, 0.95);
        const [x, z] = wallAt(F, -0.02, 0);
        const tx = (F.s * w) / 2;
        const tz = (F.c * w) / 2;
        decal(
          SB.stain,
          [x - tx, yt - 1.6 - h, z - tz],
          [x + tx, yt - 1.6 - h, z + tz],
          [x + tx, yt - 1.6, z + tz],
          [x - tx, yt - 1.6, z - tz],
          [-F.c, 0, F.s],
          rand() * 0.48,
        );
      }
      if (rand() < 0.3) {
        const s = randIn(0.35, 0.8);
        const [x, z] = wallAt(F, -0.62, randIn(-1.2, 1.2));
        SB.cloth.add(blob, color(pick(rand, weedColours), 0.15, rand), transform(x, g + 0.05, z, s, s * randIn(0.5, 1.0), s, rand() * 6));
      }
      if (H > 3.5 && rand() < 0.12) {
        const lz = randIn(-1, 1);
        const y = yt - randIn(1.9, 3.2);
        for (let k = 0; k < 3; k++)
          wallAdd(
            SB.cloth,
            blob,
            F,
            -0.12,
            y - k * 0.32,
            lz + randIn(-0.25, 0.25),
            randIn(0.3, 0.5),
            randIn(0.35, 0.6),
            0.22,
            color(pick(rand, caperColours), 0.12, rand),
          );
      }
    }
  }

  function buildButtresses(tier, { Y, SB, sp }, { stone, covered }) {
    const { i, z0, z1 } = tier;
    for (let z = z0 + 4.5; z < z1 - 3; z += BUTTRESS_EVERY) {
      if (covered(z)) continue;
      const F = frameAt(i, z);
      const yt = topY(Y, i, z);
      const g = Y(F.x - 0.5, z);
      if (yt - g < 3.4) continue;
      SB.stone.tv = g;
      wallBox(SB.stone, F, -0.35, g - 0.5, 0, 0.72, yt - 1.8 - g + 0.5, 1.5, dim(stone, 0.96));
      wallAdd(SB.stone, shapes.prism, F, 0, yt - 1.8, 0, 1.44, 0.7, 1.5, dim(stone, 0.96));
      wallCollider(sp, F, -0.36, 0, 0.42, 0.8);
    }
  }

  function buildSpouts(tier, { Y, SB, gb }, { cope, covered }, rand) {
    const { i, z0, z1 } = tier;
    for (let z = z0 + 9.3; z < z1 - 3; z += SPOUT_EVERY) {
      if (covered(z)) continue;
      const F = frameAt(i, z);
      const yt = topY(Y, i, z);
      const g = Y(F.x - 0.5, z);
      if (yt - g < 3) continue;
      wallBox(SB.stone, F, -0.32, yt - 0.62, 0, 0.75, 0.24, 0.3, cope);
      wallBox(gb, F, -0.62, yt - 0.42, 0, 0.12, 0.05, 0.14, shadow);
      const [x, z2] = wallAt(F, -0.02, 0);
      const tx = F.s * 0.5;
      const tz = F.c * 0.5;
      const h = yt - g - 1.3;
      decal(
        SB.stain,
        [x - tx, yt - 0.62 - h, z2 - tz],
        [x + tx, yt - 0.62 - h, z2 + tz],
        [x + tx, yt - 0.62, z2 + tz],
        [x - tx, yt - 0.62, z2 - tz],
        [-F.c, 0, F.s],
        0.05 + rand() * 0.4,
      );
    }
  }

  function buildParapet(tier, { Y, SB, sp }, { stone, cope }, rand, towerWidth) {
    const { i, z0, z1 } = tier;
    const openings = tier.items
      .map(q => (q.kind === 'gate' ? [q.zc - passageHalf - towerWidth, q.zc + passageHalf + towerWidth] : [q.zc - q.half, q.zc + q.half]))
      .sort((p, q) => p[0] - q[0]);
    const runs = [];
    let s = z0;
    for (const [a, b] of openings) {
      if (a > s) runs.push([s, a]);
      s = Math.max(s, b);
    }
    if (z1 > s) runs.push([s, z1]);
    for (const [ra, rb] of runs) {
      const n = Math.max(1, Math.round((rb - ra) / PARAPET_BLOCK));
      const l = (rb - ra) / n;
      for (let k = 0; k < n; k++) {
        const zm = ra + (k + 0.5) * l;
        const F = frameAt(i, zm);
        const yt = topY(Y, i, zm);
        SB.stone.tv = yt;
        wallBox(SB.stone, F, 0.26, yt - 0.05, 0, 0.52, 1.07, l + 0.02, dim(stone, 1.04 - 0.08 * rand()));
        wallBox(SB.stone, F, 0.26, yt + 1.02, 0, 0.68, 0.14, l + 0.05, cope);
        wallCollider(sp, F, 0.26, 0, 0.36, l / 2 + 0.05);
      }
    }
    for (let z = z0; z < z1; z += 6) {
      const zm = Math.min(z + 3, z1 - 3);
      const F = frameAt(i, zm);
      const dB = (backX(i, zm) - F.x) * F.c;
      wallDeck(F, (0.45 + dB) / 2, 0, (dB - 0.45) / 2, 3.05, topY(Y, i, zm));
    }
  }

  function lightWall(tier, { Y, eAt, lamp }, { covered }) {
    const { i, z0, z1 } = tier;
    for (let z = z0 + 8; z < z1 - 6; z += LAMP_EVERY) {
      if (!covered(z, 2)) {
        const F = frameAt(i, z);
        const [x, zz] = wallAt(F, -0.5, 0);
        lamp(x, zz, Y(x, zz));
      }
      const zu = z + LAMP_EVERY / 2;
      const xu = backX(i, zu) + laneHi - 0.7;
      if (zu < z1 - 6 && eAt(xu, zu) < 0.95) lamp(xu, zu);
    }
  }

  function buildEndTowers(tier, { Y, SB, gb, sp }, { stone, cope, roof }, southEndTower = true) {
    const { i } = tier;
    const ends = southEndTower === false ? [tier.z0] : [tier.z0, tier.z1];
    for (const ze of ends) {
      const F = frameAt(i, ze);
      const dB = (backX(i, ze) - F.x) * F.c;
      const g = Y(F.x - 2, ze);
      const yt = topY(Y, i, ze);
      SB.stone.tv = g;
      wallBox(SB.stone, F, dB / 2, g - 1.5, 0, dB + 1.2, yt - g + 6.5, 6.4, dim(stone, 0.98));
      wallBox(SB.stone, F, dB / 2, yt + 4.6, 0, dB + 1.6, 0.4, 6.8, cope);
      wallAdd(gb, shapes.pyr, F, dB / 2, yt + 5, 0, dB + 2.0, 3.2, 7.2, roof);
      wallCollider(sp, F, dB / 2, 0, dB / 2 + 0.6, 3.2);
      for (const sg of [-1, 1]) wallBox(gb, F, -0.62, yt + 1.6, sg * 1.6, 0.05, 1.2, 0.18, shadow);
    }
  }

  function buildWallBody(tier, city, look, rand, randIn, { towerWidth, southEndTower = true }) {
    buildFace(tier, city, look);
    buildFooting(tier, city, look, rand, randIn);
    buildButtresses(tier, city, look);
    buildSpouts(tier, city, look, rand);
    buildParapet(tier, city, look, rand, towerWidth);
    lightWall(tier, city, look);
    buildEndTowers(tier, city, look, southEndTower);
  }

  return {
    tierLook,
    repairPatch,
    buildFace,
    buildFooting,
    buildButtresses,
    buildSpouts,
    buildParapet,
    lightWall,
    buildEndTowers,
    buildWallBody,
  };
}
