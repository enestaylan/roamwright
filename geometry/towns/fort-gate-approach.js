/**
 * Exterior approaches for walled city gates: raised cobbled road causeways with kerbs, soil embankments, walkable decks,
 * and roadside lean-to shelters; and fanned cobbled gate aprons with kerbstones, approach verge lamps, horse troughs,
 * waiting-traffic props, and outskirt shacks. Worker-safe.
 *
 * ```js
 * buildGateApron({ gate: { x: 0, z: 0, nx: 0, nz: -1, approachLamps: [8, 16] }, ground: groundAt, stone: into, lamp: (x, z) => into.box(x, 1, z, 0.2, 2, 0.2, [0.1, 0.1, 0.1]) });
 * ```
 *
 * @level part
 * @need a cobbled place before a town's gate, or a raised road up to it
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { createHash, mulberry32, pickR as defaultPick } from '../../math/numbers/random.js';
import { C as defaultColor, TRS as defaultTransform } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

const defaultHash2 = createHash(0);
const DEFAULT_CAUSEWAY_CLOTHS = [0x6a5a44, 0x7a6a50, 0x8a7a5a, 0x5a4a3a, 0x9a8a6a];
const DEFAULT_APRON_CLOTHS = [0x6a5a44, 0x7a6a50, 0x5a4a3a, 0x8a7a5a];

/**
 * Builds a raised, cobbled road causeway leading outward from a city gate along a fine road polyline, with cobble joints,
 * kerbstones, sloped soil embankments, walkable decks, and optional roadside lean-to shacks.
 * @param {object} options - Road polyline, terrain, builders, and placement hooks.
 * @param {Array<[number, number]>} options.road - Ordered road points ending at the gate; walked backward outward.
 * @param {(x: number, z: number) => number} options.ground - Ground height sampler in metres.
 * @param {object} options.stone - Masonry geometry builder (`GeometryBuilder`).
 * @param {object} options.cloth - Earth/embankment geometry builder (`GeometryBuilder`).
 * @param {object[]} [options.decks] - Array receiving walkable deck records.
 * @param {object} options.shapes - Unit shapes (`{ box }`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {(x: number, y: number, seed: number) => number} [options.hash] - Deterministic 2D hash in `[0, 1)`.
 * @param {(rng: () => number, list: Array<any>) => any} [options.pick] - Seeded array picker.
 * @param {(x: number, z: number) => boolean} [options.stopAt] - Stops the causeway before an obstacle (e.g. a river bank).
 * @param {object} [options.shacks] - Optional roadside lean-to placement config `{ count, seed, canPlace, place, leanTo, cloths }`.
 * @returns {Array<[number, number, number, number]>} Sampled causeway spine `[x, z, nx, nz]`.
 */
export function buildGateCauseway({
  road,
  ground,
  stone,
  cloth,
  decks = [],
  shapes,
  color = defaultColor,
  transform = defaultTransform,
  hash = defaultHash2,
  pick = defaultPick,
  stopAt = () => false,
  shacks = null,
}) {
  const cob = color(0x8a8274);
  const kerb = color(0x9a9282);
  const soil = color(0x4c5232);
  const step = 3.0;
  const line = [];
  let acc = 0;
  for (let i = road.length - 1; i > 0 && acc < 44; i--) {
    const a = road[i];
    const b = road[i - 1];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    acc += d;
    if (acc >= 3.2 + line.length * step) line.push([a[0], a[1], (b[0] - a[0]) / d, (b[1] - a[1]) / d]);
  }

  for (let k = 0; k < line.length; k++) {
    const [x, z, nx, nz] = line[k];
    const s = 3.2 + k * step;
    const rot = Math.atan2(-nz, nx);
    const px = -nz;
    const pz = nx;
    if (stopAt(x, z)) break;
    const lift = s < 32 ? 0.55 : (0.55 * Math.max(0, 44 - s)) / 12;
    const roadY = Math.max(ground(x + px * 2.6, z + pz * 2.6), ground(x - px * 2.6, z - pz * 2.6), ground(x, z)) + lift;
    stone.box(x, roadY - 1.8, z, step + 0.4, 1.8, 5.0, dim(cob, 0.92 + 0.12 * hash(k, 3, 5952)), rot);
    for (let q = 0; q < 6; q++)
      stone.box(x + nx * (q * 0.5 - 1.25), roadY - 0.03, z + nz * (q * 0.5 - 1.25), 0.05, 0.05, 4.9, [0.05, 0.048, 0.044], rot);
    for (const side of [-1, 1]) {
      stone.box(
        x + px * side * 2.65,
        roadY - 0.6,
        z + pz * side * 2.65,
        step + 0.4,
        0.75,
        0.34,
        dim(kerb, 0.9 + 0.15 * hash(k, side, 5953)),
        rot,
      );
      if (lift > 0.3)
        cloth.add(
          shapes.box,
          dim(soil, 0.85 + 0.2 * hash(k, side, 5954)),
          transform(x + px * side * 2.85, roadY - 0.62, z + pz * side * 2.85, step + 0.1, 0.12, 1.9, rot, side * 0.42),
        );
    }
    decks.push({ x, z, hx: step / 2 + 0.2, hz: 2.5, c: Math.cos(rot), s: Math.sin(rot), y: roadY });
  }

  if (shacks && line.length) {
    const shackRandom = mulberry32(shacks.seed ?? 5951);
    const shackBetween = (a, b) => a + shackRandom() * (b - a);
    const cloths = shacks.cloths ?? DEFAULT_CAUSEWAY_CLOTHS;
    const count = shacks.count ?? 9;
    for (let q = 0; q < count; q++) {
      const k = Math.min(line.length - 1, 4 + q);
      const [lx, lz, nx, nz] = line[k];
      const sg = q % 2 ? 1 : -1;
      const off = shackBetween(5.2, 8.5);
      const x = lx + nx * shackBetween(-1.2, 1.2) - nz * sg * off;
      const z = lz + nz * shackBetween(-1.2, 1.2) + nx * sg * off;
      if (shacks.canPlace && !shacks.canPlace(x, z)) continue;
      const yaw = Math.atan2(nz * sg, -nx * sg) + shackBetween(-0.3, 0.3);
      shacks.place(x, ground(x, z), z, yaw, (B, R) => shacks.leanTo(B, R, color(pick(R, cloths), 0.15, R)), shackRandom);
    }
  }

  return line;
}

/**
 * Builds a fanned cobbled apron outside a polyline city gate, with kerbstones, approach verge lamps, waiting-traffic
 * props (brazier, bench, carts, horse trough and hitching rail, goods, crates), and optional roadside lean-tos.
 * @param {object} options - Gate frame, ground sampler, builders, and prop hooks.
 * @param {{ x: number, z: number, nx: number, nz: number, approachLamps?: number[] }} options.gate - Gate frame.
 * @param {(x: number, z: number) => number} options.ground - Ground height sampler in metres.
 * @param {object} options.stone - Masonry geometry builder (`GeometryBuilder`).
 * @param {(x: number, z: number) => void} [options.lamp] - Approach lamp callback.
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {(x: number, y: number, seed: number) => number} [options.hash] - Deterministic 2D hash in `[0, 1)`.
 * @param {(rng: () => number, list: Array<any>) => any} [options.pick] - Seeded array picker.
 * @param {(x: number, z: number, radius: number, topY: number) => boolean} [options.clearOf] - Clearance check before placing props.
 * @param {(x: number, y: number, z: number, ry: number, fn: Function, rng: () => number, hx?: number, hz?: number) => void} [options.placeProp] - Places a prop and optional collider.
 * @param {object} [options.props] - Prop builders `{ brazier, bench, cart, goods, crates, leanTo }`.
 * @param {boolean} [options.shacks=true] - Whether to place roadside lean-to shacks beyond the apron.
 * @param {number[]} [options.shackCloths] - sRGB hex awning colours for roadside shacks.
 * @returns {void}
 */
export function buildGateApron({
  gate,
  ground,
  stone,
  lamp = () => {},
  color = defaultColor,
  hash = defaultHash2,
  pick = defaultPick,
  clearOf = () => true,
  placeProp = null,
  props = null,
  shacks = true,
  shackCloths = DEFAULT_APRON_CLOTHS,
}) {
  const apronRandom = mulberry32(6101 + Math.round(gate.x * 7 + gate.z));
  const apronBetween = (a, b) => a + apronRandom() * (b - a);
  const { x: gx, z: gz, nx, nz } = gate;
  const px = -nz;
  const pz = nx;
  const cob = color(0x847c6c);

  sampleSurface(
    stone,
    24,
    16,
    (u, v) => {
      const d = 2.4 + v * 15;
      const w = (8 + v * 9) * (u - 0.5);
      const x = gx + nx * d + px * w;
      const z = gz + nz * d + pz * w;
      return [x, ground(x, z) + (u === 0 || u === 1 || v === 1 ? -0.18 : 0.09), z];
    },
    (u, v) => dim(cob, 0.88 + 0.22 * hash((u * 24) | 0, (v * 16) | 0, 6102)),
    { flip: true },
  );

  for (const sg of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const d0 = 2.4 + k * 2.5;
      const d1 = d0 + 2.5;
      const w0 = ((8 + ((d0 - 2.4) / 15) * 9) / 2) * sg;
      const w1 = ((8 + ((d1 - 2.4) / 15) * 9) / 2) * sg;
      const ax = gx + nx * d0 + px * w0;
      const az = gz + nz * d0 + pz * w0;
      const bx = gx + nx * d1 + px * w1;
      const bz = gz + nz * d1 + pz * w1;
      stone.box(
        (ax + bx) / 2,
        ground((ax + bx) / 2, (az + bz) / 2) - 0.3,
        (az + bz) / 2,
        Math.hypot(bx - ax, bz - az) + 0.1,
        0.5,
        0.3,
        dim(cob, 1.12),
        Math.atan2(-(bz - az), bx - ax),
      );
    }
  }

  for (const d of gate.approachLamps ?? []) {
    const verge = 4.3 + (d - 2.4) * 0.3;
    for (const side of [-1, 1]) lamp(gx + nx * d + px * verge * side, gz + nz * d + pz * verge * side);
  }

  if (!placeProp || !props) return;
  const put = (d, w, ry, fn, hx, hz) => {
    const x = gx + nx * d + px * w;
    const z = gz + nz * d + pz * w;
    if (!clearOf(x, z, 3, ground(x, z) + 3)) return;
    placeProp(x, ground(x, z), z, ry, fn, apronRandom, hx, hz);
  };
  const face = Math.atan2(nx, nz);
  put(5.5, 6.2, face + Math.PI / 2, props.brazier);
  put(4.5, 7.6, face + 1.3, props.bench, 0.9, 0.3);
  put(9, -8.2, face + apronBetween(-0.4, 0.4), props.cart, 1.2, 2);
  put(14.5, -9.8, face + apronBetween(-0.4, 0.4), props.cart, 1.2, 2);
  // Watering trough and timber hitching rail outside the gate
  put(
    3.8,
    -6.4,
    face + Math.PI / 2,
    (B, R) => {
      B.wood.box(0, 0, 0, 2.2, 0.65, 0.7, color(0x4a3a2a, 0.1, R));
      B.cloth.box(0, 0.5, 0, 2.0, 0.06, 0.5, [0.05, 0.07, 0.08]);
      for (const sx of [-1.4, 1.4]) B.wood.box(sx, 0, 1.2, 0.14, 1.1, 0.14, color(0x4a3a2a));
      B.wood.box(0, 1.0, 1.2, 3.0, 0.1, 0.1, color(0x4a3a2a));
    },
    1.1,
    0.4,
  );
  put(16, 7.5, face + apronBetween(-0.3, 0.3), props.goods, 1.6, 1);
  put(11, 9.6, face + 0.4, (B, R) => props.crates(B, R, 2), 0.8, 0.5);
  put(12, 8.8, face + apronBetween(-0.3, 0.3), props.goods, 1.6, 1);
  put(7.5, -9.5, face + 1.5, (B, R) => props.crates(B, R, 3), 1.2, 0.5);
  if (shacks && props.leanTo) {
    for (let k = 0; k < 4; k++) {
      const sg = k % 2 ? 1 : -1;
      put(
        22 + k * 4.5,
        sg * apronBetween(9, 13),
        face + (sg > 0 ? -Math.PI / 2 : Math.PI / 2) + apronBetween(-0.3, 0.3),
        (B, R) => props.leanTo(B, R, color(pick(R, shackCloths), 0.15, R)),
        1.5,
        1.4,
      );
    }
  }
}
