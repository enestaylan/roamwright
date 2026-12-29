/**
 * Terraced retaining-wall masonry body: coursed ashlar and repair-patched wall face, paved upper walk, stepped footing
 * and string courses, runoff stains, wall weeds, buttresses, drainage spouts, open parapets, street lamps, and square
 * pyramid-roofed end towers. Pairs with `fort-terrace-plan.js` and `fort-terrace-gates.js`. Worker-safe.
 *
 * ```js
 * const line = (tier, z) => Math.sin(z * 0.01) * 4,
 *   ground = x => (x > 2 ? 7 : 1); // the terrace over it, and the street under it
 * const frame = createTerraceFrame({ tierBand: (tier, z) => [line(tier, z), line(tier, z) + 4] });
 * const tier = planTerrace({ index: 0, frame, tierLine: line, centerZ: 0, inside: (x, z) => Math.abs(z) < 70, ground, gatePlaces: [0], keep: [] });
 * const { tierLook, buildFace } = createTerraceWall({ frame, shapes: createUnitShapes() });
 * buildFace(tier, { Y: ground, SB: createKitFrame().kitNew() }, tierLook(tier, { stoneHex: 0xa69a82, roofHex: 0xc67051 }));
 * ```
 *
 * @level place
 * @need a high retaining wall along a terrace, old, patched and with plants in its joints
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { createHash, pickR as defaultPick } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { C as defaultColor, TRS as defaultTransform } from '../builder/primitives.js';
import { kitDecal as defaultDecal } from './house-kit-marks.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { TERRACE_DEFAULTS } from './fort-terrace-plan.js';
import { SUNK } from './fort-parts.js';

const defaultHash2 = createHash(0);

// Course heights above the lowest point of a 4-bay stretch so bond courses run level even as the ground climbs.
const ROWS = [-1.3, 0, 0.8, 1.55, 2.3, 2.64, 3.4, 4.25, 5.1, 5.44, 6.3, 7.25, 8.2, 8.54, 9.5, 10.6, 11.8];
const COURSE = [2.3, 5.1, 8.2];
const BAY = 3; // metres of wall per bay; the face is built in stretches of four bays
const BUTTRESS_EVERY = 9.6; // spacing between buttresses along high stretches, metres
const SPOUT_EVERY = 19.2; // spacing between drainage spouts, metres
const LAMP_EVERY = 22; // spacing between upper/lower wall lamps, metres
const PARAPET_BLOCK = 2.5; // parapet stone block length, metres
const WALL_WEEDS = ['nettle', 'sedge', 'thistle', 'sedge']; // what grows in the dirt at a wall's foot

/**
 * Creates a terraced retaining-wall masonry body builder bound to a terrace frame helper, unit shapes, and styling hooks.
 * @param {object} options - Frame helpers, unit shapes, and callbacks.
 * @param {object} options.frame - Frame helper bundle from `createTerraceFrame`.
 * @param {object} options.shapes - Unit shapes (`{ prism, pyr }`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {(x: number, y: number, seed: number) => number} [options.hash] - Deterministic 2D hash in `[0, 1)`.
 * @param {(rng: () => number, list: Array<any>) => any} [options.pick] - Seeded array element picker.
 * @param {Function} [options.decal] - Quad decal helper (`kitDecal`).
 * @param {number} [options.passageHalf=2.2] - Half-width of a gate passage in metres.
 * @param {number} [options.laneHi=4.6] - Width of the upper lane along the back of the terrace walk in metres.
 * @param {number[]} [options.shadow] - Linear RGB colour for spout mouths and arrow loops.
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
  color = defaultColor,
  transform = defaultTransform,
  hash = defaultHash2,
  pick = defaultPick,
  decal = defaultDecal,
  passageHalf = TERRACE_DEFAULTS.passageHalf,
  laneHi = 4.6,
  shadow = TERRACE_DEFAULTS.shadow,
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

  function buildFace(tier, { Y: groundAt, SB: builders }, look) {
    const { i, z0 } = tier;
    const { stone, bays, bayLength: dz } = look;
    for (let firstBay = 0; firstBay < bays; firstBay += 4) {
      const lastBay = Math.min(bays, firstBay + 4);
      const fromZ = z0 + firstBay * dz;
      const toZ = z0 + lastBay * dz;
      const bayCount = lastBay - firstBay;
      let foot = 1e9;
      for (let q = 0; q <= bayCount; q++) foot = Math.min(foot, groundAt(faceX(i, fromZ + q * dz) - 0.5, fromZ + q * dz));
      builders.stone.tv = foot;
      const columns = bayCount * 3;
      const rows = ROWS.length;
      const faceAt = (u, v) => {
        const z = lerp(fromZ, toZ, u);
        const a = faceX(i, z);
        const t = topY(groundAt, i, z);
        const j = Math.round(v * rows);
        const f = groundAt(a - 0.5, z) - 1.3;
        return [a, j === rows ? t : j === 0 ? f : Math.max(f, Math.min(t, foot + ROWS[j])), z];
      };
      const patches = Array.from({ length: bayCount }, (_, k) => repairPatch(i, firstBay, k));
      sampleSurface(
        builders.stone,
        columns,
        rows,
        faceAt,
        (u, v) => {
          const iu = Math.floor(u * columns);
          const jv = Math.floor(v * rows);
          const z = lerp(fromZ, toZ, u);
          const up = ROWS[jv] + (ROWS[jv + 1] ?? ROWS[jv]);
          const hi = topY(groundAt, i, z) - foot;
          const n = hash(firstBay * 3 + iu, jv, 811 + i);
          const p = patches[Math.floor(iu / 3)];
          if (p && iu >= p.u0 && iu < p.u1 && jv >= p.v0 && jv < p.v1 && ROWS[jv + 1] < hi - 2)
            return p.rubble ? dim(rubble, 0.82 + 0.3 * n) : dim(ashlar, p.tone * (0.95 + 0.1 * n));
          if (COURSE.includes(ROWS[jv]) && up / 2 < hi - 2) return dim(stone, 0.62 + 0.08 * n);
          return dim(stone, 0.88 + 0.2 * n);
        },
        { flip: true },
      );
      builders.stone.tv = foot - 20;
      sampleSurface(
        builders.stone,
        bayCount,
        2,
        (u, v) => {
          const z = lerp(fromZ, toZ, u);
          return [lerp(faceX(i, z), backX(i, z) + 0.15, v), topY(groundAt, i, z), z];
        },
        (u, v) => dim(paving, 0.9 + 0.16 * hash(firstBay + ((u * bayCount) | 0), (v * 2) | 0, 821 + i)),
        { flip: true },
      );
    }
  }

  // `plant(name, tone, matrix)`, if the city has one, takes the weeds at the wall's foot and the creeper that hangs from its joints, by
  // `PLANT_NAMES` (`createPlantList`).
  function buildFooting(tier, { Y, SB: builders, plant = () => {} }, look, rand, randIn) {
    const { i, z0 } = tier;
    const { plinth, cope, bays, bayLength: dz, covered } = look;
    for (let q = 0; q < bays; q++) {
      const zm = z0 + (q + 0.5) * dz;
      const frame = frameAt(i, zm);
      const wallTop = topY(Y, i, zm);
      const ground = Y(frame.x - 0.5, zm);
      const height = wallTop - ground;
      builders.stone.tv = ground;
      wallBox(builders.stone, frame, -0.22, ground - 0.6, 0, 0.6, 1.32, dz + 0.04, dim(plinth, 0.94 + 0.12 * rand()));
      if (height > 3) wallBox(builders.stone, frame, -0.1, wallTop - 1.55, 0, 0.32, 0.24, dz + 0.04, cope);
      if (height > 2.5 && rand() < 0.45 && !covered(zm, 0)) {
        const w = randIn(1.2, 3.2);
        const h = (height - 1.8) * randIn(0.35, 0.95);
        const [x, z] = wallAt(frame, -0.02, 0);
        const tx = (frame.s * w) / 2;
        const tz = (frame.c * w) / 2;
        decal(
          builders.stain,
          [x - tx, wallTop - 1.6 - h, z - tz],
          [x + tx, wallTop - 1.6 - h, z + tz],
          [x + tx, wallTop - 1.6, z + tz],
          [x - tx, wallTop - 1.6, z - tz],
          [-frame.c, 0, frame.s],
          rand() * 0.48,
        );
      }
      if (rand() < 0.3) {
        const s = randIn(0.35, 0.8);
        const [x, z] = wallAt(frame, -0.62, randIn(-1.2, 1.2));
        const weed = pick(rand, WALL_WEEDS),
          shade = 0.8 + 0.3 * rand(),
          tall = s * randIn(0.9, 1.4);
        plant(weed, [shade, shade, shade], transform(x, ground - 0.02, z, s, tall, s, rand() * 6));
      }
      if (height > 3.5 && rand() < 0.12) {
        const lz = randIn(-1, 1);
        const y = wallTop - randIn(1.9, 3.2);
        for (let k = 0; k < 3; k++) {
          const [x, z] = wallAt(frame, -0.03, lz + randIn(-0.25, 0.25)),
            wide = randIn(0.7, 1.1),
            tall = randIn(0.6, 1.2);
          for (let n = 0; n < 2; n++) rand(); // passed over, so that what is drawn after keeps its place
          if (k < 2) plant('trailer', [1, 1, 1], transform(x, y - k * 0.2, z, wide, tall, wide, Math.atan2(-frame.c, frame.s)));
        }
      }
    }
  }

  function buildButtresses(tier, { Y, SB: builders, sp: space }, { stone, covered }) {
    const { i, z0, z1 } = tier;
    for (let z = z0 + 4.5; z < z1 - 3; z += BUTTRESS_EVERY) {
      if (covered(z)) continue;
      const F = frameAt(i, z);
      const yt = topY(Y, i, z);
      const g = Y(F.x - 0.5, z);
      if (yt - g < 3.4) continue;
      builders.stone.tv = g;
      wallBox(builders.stone, F, -0.35, g - 0.5, 0, 0.72, yt - 1.8 - g + 0.5, 1.5, dim(stone, 0.96));
      wallAdd(builders.stone, shapes.prism, F, 0, yt - 1.8, 0, 1.44, 0.7, 1.5, dim(stone, 0.96));
      wallCollider(space, F, -0.36, 0, 0.42, 0.8);
    }
  }

  function buildSpouts(tier, { Y, SB: builders, gb: builder }, { cope, covered }, rand) {
    const { i, z0, z1 } = tier;
    for (let z = z0 + 9.3; z < z1 - 3; z += SPOUT_EVERY) {
      if (covered(z)) continue;
      const frame = frameAt(i, z);
      const wallTop = topY(Y, i, z);
      const g = Y(frame.x - 0.5, z);
      if (wallTop - g < 3) continue;
      wallBox(builders.stone, frame, -0.32, wallTop - 0.62, 0, 0.75, 0.24, 0.3, cope);
      wallBox(builder, frame, -0.62, wallTop - 0.42, 0, 0.12, 0.05, 0.14, shadow);
      const [x, z2] = wallAt(frame, -0.02, 0);
      const tx = frame.s * 0.5;
      const tz = frame.c * 0.5;
      const h = wallTop - g - 1.3;
      decal(
        builders.stain,
        [x - tx, wallTop - 0.62 - h, z2 - tz],
        [x + tx, wallTop - 0.62 - h, z2 + tz],
        [x + tx, wallTop - 0.62, z2 + tz],
        [x - tx, wallTop - 0.62, z2 - tz],
        [-frame.c, 0, frame.s],
        0.05 + rand() * 0.4,
      );
    }
  }

  function buildParapet(tier, { Y: groundAt, SB: builders, sp: space }, { stone, cope }, rand, towerWidth) {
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
        const yt = topY(groundAt, i, zm);
        builders.stone.tv = yt;
        wallBox(builders.stone, F, 0.26, yt - 0.05, 0, 0.52, 1.07, l + 0.02, dim(stone, 1.04 - 0.08 * rand()));
        wallBox(builders.stone, F, 0.26, yt + 1.02, 0, 0.68, 0.14, l + 0.05, cope);
        wallCollider(space, F, 0.26, 0, 0.36, l / 2 + 0.05);
      }
    }
    for (let z = z0; z < z1; z += 6) {
      const zm = Math.min(z + 3, z1 - 3);
      const F = frameAt(i, zm);
      const dB = (backX(i, zm) - F.x) * F.c;
      wallDeck(F, (0.45 + dB) / 2, 0, (dB - 0.45) / 2, 3.05, topY(groundAt, i, zm));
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

  function buildEndTowers(tier, { Y, SB: builders, gb: builder, sp: space }, { stone, cope, roof }, southEndTower = true) {
    const { i } = tier;
    const ends = southEndTower === false ? [tier.z0] : [tier.z0, tier.z1];
    for (const ze of ends) {
      const F = frameAt(i, ze);
      const dB = (backX(i, ze) - F.x) * F.c;
      const g = Y(F.x - 2, ze);
      const yt = topY(Y, i, ze);
      builders.stone.tv = g;
      wallBox(builders.stone, F, dB / 2, g - 1.5, 0, dB + 1.2, yt - g + 6.5 - SUNK, 6.4, dim(stone, 0.98));
      wallBox(builders.stone, F, dB / 2, yt + 4.6, 0, dB + 1.6, 0.4, 6.8, cope);
      wallAdd(builder, shapes.pyr, F, dB / 2, yt + 5, 0, dB + 2.0, 3.2, 7.2, roof);
      wallCollider(space, F, dB / 2, 0, dB / 2 + 0.6, 3.2);
      for (const sg of [-1, 1]) wallBox(builder, F, -0.62, yt + 1.6, sg * 1.6, 0.05, 1.2, 0.18, shadow);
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
