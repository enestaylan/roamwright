/**
 * Terraced retaining-wall landings, stepped cart ramps, masonry stair flights, buttressed flight side walls, and
 * twin-towered terrace gatehouses (open arches with tablets, timber-leafed gates, or spiked-portcullis watch
 * gatehouses). Worker-safe.
 *
 * ```js
 * const { wallAt, wallBox, wallAdd, wallDeck } = createTerraceFrame({ tierBand: () => [0, 4] });
 * const { buildLandings } = createTerraceGates({ wallAt, wallBox, wallAdd, wallDeck, shapes: createUnitShapes() });
 * const gate = { kind: 'gate', zc: 0, half: 3.2, F: { x: 0, z: 0, d: 0, ry: 0, c: 1, s: 0 }, yT: 6, sides: [{ dir: 1, type: 'ramp', len: 18 }, { dir: -1, type: 'stair', len: 10 }] };
 * const place = { Y: groundAt, SB: createKitFrame().kitNew(), gb: into, sp: { id: 'terrace', grid: new Map() }, lamp() {} },
 *   look = { stone: [0.35, 0.31, 0.25], cope: [0.48, 0.43, 0.35], plinth: [0.21, 0.18, 0.14], roof: [0.16, 0.2, 0.25] };
 * buildLandings([gate], () => ({ depth: 5, towerWidth: 3.4, towerHeight: 11, crenellated: true, closing: 'gatehouse' }), place, look, mulberry32(5));
 * ```
 *
 * @level part
 * @need a gate in the wall of a terrace, with the ramp or the steps up to it
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { createHash } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { C as defaultColor } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { SUNK } from './fort-parts.js';

const defaultHash2 = createHash(0);

const STEP_DEEP = 0.3;
const STEP_HIGH = 0.17;
const RAMP_TREAD = 1.5; // spacing between stepped-ramp kerbstones in metres
const ARCH_SPRING = 3.0; // gate arch springing height above landing in metres
const FLIGHT_BAY = 3.6; // buttress spacing along elevated flight side walls in metres
const FLIGHT_LAMP_LONG = 9; // flight length threshold for an intermediate parapet lamp in metres

const DEFAULT_IRON = [0.03, 0.03, 0.032];
const DEFAULT_SHADOW = [0.02, 0.018, 0.016];

/**
 * Creates a terrace-wall landing, ramp/stair flight, and gatehouse builder bound to a wall-frame coordinate system and
 * world hooks.
 * @param {object} options - Wall-frame helpers, proportions, shapes, and callbacks.
 * @param {number} [options.landingDepth=3.6] - Depth a landing projects from the retaining wall face in metres.
 * @param {number} [options.passageHalf=2.2] - Half-width of a gate passage in metres.
 * @param {number} [options.rampRise] - Cart ramp slope (rise per metre).
 * @param {number} [options.stairRise] - Stair slope (rise per metre).
 * @param {Function} options.wallAt - Maps `(frame, lx, lz) => [x, z]`.
 * @param {Function} options.wallBox - Places an oriented box in `frame`.
 * @param {Function} options.wallAdd - Places an oriented unit geometry in `frame`.
 * @param {Function} [options.wallCollider] - Registers a box collider in `frame`.
 * @param {Function} [options.wallDeck] - Registers a walkable deck in `frame`.
 * @param {object} options.shapes - Unit shapes (`{ prism, pyr, cone6 }`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {(x: number, y: number, seed: number) => number} [options.hash] - Deterministic 2D hash in `[0, 1)`.
 * @param {(target: object, x: number, y: number, z: number, yaw: number, rng: () => number) => void} [options.onBrazier] - Optional callback placing a brazier and its fire/collider on a gatehouse landing.
 * @param {number[]} [options.iron] - Linear RGB iron colour.
 * @param {number[]} [options.shadow] - Linear RGB loophole shadow colour.
 * @returns {{
 *   buildLanding: Function,
 *   buildFlight: Function,
 *   dressFlight: Function,
 *   buildGateTowers: Function,
 *   buildGateArch: Function,
 *   buildGateLeaves: Function,
 *   buildGatehouse: Function,
 *   buildGate: Function,
 *   buildLandings: Function,
 * }}
 */
export function createTerraceGates({
  landingDepth = 3.6,
  passageHalf = 2.2,
  rampRise = 1 / 4.2,
  stairRise = 0.17 / 0.3,
  wallAt,
  wallBox,
  wallAdd,
  wallCollider = () => {},
  wallDeck = () => {},
  shapes,
  color = defaultColor,
  hash = defaultHash2,
  onBrazier = () => {},
  iron = DEFAULT_IRON,
  shadow = DEFAULT_SHADOW,
}) {
  const landing = landingDepth;

  function buildLanding(item, { Y, SB: builders, sp: space }, { stone, cope }) {
    const { F: frame, yT: topY, half } = item;
    const gL = Y(frame.x - landing / 2, frame.z);
    builders.stone.tv = gL;
    wallBox(builders.stone, frame, -landing / 2 + 0.3, gL - 1.2, 0, landing + 0.6, topY - gL + 1.2, half * 2, dim(stone, 0.97));
    wallBox(builders.stone, frame, -landing + 0.25, topY, 0, 0.5, 1.0, half * 2, dim(stone, 1.04));
    wallBox(builders.stone, frame, -landing + 0.25, topY + 1.0, 0, 0.66, 0.13, half * 2 + 0.06, cope);
    wallCollider(space, frame, -landing + 0.25, 0, 0.35, half);
    wallDeck(frame, -landing / 2 + 0.5, 0, landing / 2, half, topY);
    if (item.kind === 'stair') {
      const e = -item.sides[0].dir;
      wallBox(builders.stone, frame, -landing / 2, topY, e * (half - 0.25), landing, 1.0, 0.5, dim(stone, 1.04));
      wallBox(builders.stone, frame, -landing / 2, topY + 1.0, e * (half - 0.25), landing + 0.06, 0.13, 0.66, cope);
      wallCollider(space, frame, -landing / 2, e * (half - 0.25), landing / 2, 0.35);
    }
  }

  function dressFlight(item, side, { Y, SB: builders, sp: space, lamp }, { stone, cope, plinth }, rand) {
    const { F: frame, yT: topY, half } = item;
    const { dir, len: length } = side;
    const sl = side.type === 'ramp' ? rampRise : stairRise;
    const ang = Math.atan(sl);
    const yAt = s => topY - sl * s;
    const footAt = s => Y(...wallAt(frame, -landing - 0.4, dir * (half + s)));
    builders.stone.tv = footAt(length);
    wallBox(
      builders.stone,
      frame,
      -landing,
      yAt(length / 2) - 0.32,
      dir * (half + length / 2),
      0.2,
      0.24,
      length / Math.cos(ang) + 0.1,
      cope,
      dir * ang,
    );
    const bays = Math.max(1, Math.round(length / FLIGHT_BAY));
    const bay = length / bays;
    for (let k = 0; k < bays; k++) {
      const s = (k + 0.5) * bay;
      const g = footAt(s);
      const lz = dir * (half + s);
      if (yAt(s) - g < 0.9) continue;
      wallBox(builders.stone, frame, -landing - 0.1, g - 0.6, lz, 0.32, 1.05, bay + 0.04, dim(plinth, 0.94 + 0.12 * rand()));
      const s0 = k * bay;
      if (k === 0 || yAt(s0) - footAt(s0) < 2.6) continue;
      const top = yAt(s0) - 1.0;
      const bz = dir * (half + s0);
      wallBox(builders.stone, frame, -landing - 0.35, footAt(s0) - 0.5, bz, 0.72, top - footAt(s0) + 0.5, 0.9, dim(stone, 0.96));
      wallAdd(builders.stone, shapes.prism, frame, -landing, top, bz, 1.44, 0.6, 0.9, dim(stone, 0.96));
      wallCollider(space, frame, -landing - 0.36, bz, 0.42, 0.5);
    }
    const [fx, fz] = wallAt(frame, -landing - 0.7, dir * (half + length - 0.5));
    lamp(fx, fz);
    if (length > FLIGHT_LAMP_LONG) {
      const [px, pz] = wallAt(frame, -landing + 0.25, dir * (half + length / 2));
      lamp(px, pz, yAt(length / 2) + 1.17);
    }
  }

  // A stair up to the wall: each step a block down to the ground, with a worn edge.
  function stairFlight({ length, topY, dir, half, groundAt, frame, builders, stone, rand }) {
    const n = Math.ceil(length / STEP_DEEP);
    for (let k = 0; k < n; k++) {
      const stepStart = k * STEP_DEEP;
      const stepTop = topY - STEP_HIGH * (k + 1);
      const lz = dir * (half + stepStart + 0.15);
      const gg = groundAt(...wallAt(frame, -landing / 2, lz));
      if (stepTop < gg - 0.1) break;
      wallBox(
        builders.stone,
        frame,
        -landing / 2 + 0.52,
        gg - 0.4,
        lz,
        landing + 0.15,
        stepTop - gg + 0.4,
        0.31,
        dim(stone, 0.9 + 0.12 * rand()),
      );
      wallBox(
        builders.stone,
        frame,
        -landing / 2 + 0.52,
        stepTop - 0.05,
        dir * (half + stepStart + 0.03),
        landing + 0.15,
        0.06,
        0.07,
        dim(stone, 0.72),
      );
    }
  }

  // A ramp up to the wall: its slope, and ribs of stone across it for the feet.
  function rampFlight({ builders, length, lzAt, frame, yAt, half, dir, cope, rand }) {
    sampleSurface(
      builders.stone,
      Math.max(2, Math.ceil(length / 0.55)),
      2,
      (u, v) => {
        const lz = lzAt(u);
        const [x, z] = wallAt(frame, lerp(-landing + 0.45, 0.6, v), lz);
        return [x, yAt(Math.abs(lz) - half) + 0.04, z];
      },
      (u, v) => dim(color(0x8a8274), 0.88 + 0.14 * hash((u * 200) | 0, (v * 2) | 0, 831)),
      { flip: true },
    );
    for (let s = RAMP_TREAD; s < length - 0.4; s += RAMP_TREAD)
      wallBox(
        builders.stone,
        frame,
        -landing / 2 + 0.37,
        yAt(s) - 0.12,
        dir * (half + s),
        landing - 0.15,
        0.26,
        0.34,
        dim(cope, 0.86 + 0.1 * rand()),
      );
  }

  function buildFlight(item, side, city, look, rand) {
    const { Y: groundAt, SB: builders, sp: space } = city;
    const { stone, cope } = look;
    const { F: frame, yT: topY, half } = item;
    const dir = side.dir;
    const length = side.len;
    const ramp = side.type === 'ramp';
    const slope = ramp ? rampRise : stairRise;
    const ang = Math.atan(slope);
    const middleZ = dir * (half + length / 2);
    const yAt = s => topY - slope * s;
    const lzAt = u => (dir < 0 ? -(half + length * (1 - u)) : half + length * u);
    builders.stone.tv = groundAt(frame.x - landing, frame.z + dir * (half + length));
    sampleSurface(
      builders.stone,
      Math.max(2, Math.ceil(length / 2)),
      1,
      (u, v) => {
        const lz = lzAt(u);
        const [x, z] = wallAt(frame, -landing, lz);
        return [x, lerp(groundAt(x, z) - 1.0, yAt(Math.abs(lz) - half) + (ramp ? 0.04 : 0.12), v), z];
      },
      dim(stone, 0.95),
      { flip: true },
    );
    const middleY = yAt(length / 2);
    wallBox(
      builders.stone,
      frame,
      -landing + 0.25,
      middleY + 0.04,
      middleZ,
      0.5,
      0.98,
      length / Math.cos(ang) + 0.1,
      dim(stone, 1.04),
      dir * ang,
    );
    wallBox(
      builders.stone,
      frame,
      -landing + 0.25,
      middleY + 0.04 + Math.cos(dir * ang) * 0.98,
      middleZ + Math.sin(dir * ang) * 0.98,
      0.66,
      0.13,
      length / Math.cos(ang) + 0.16,
      cope,
      dir * ang,
    );
    if (ramp) {
      rampFlight({ builders, length, lzAt, frame, yAt, half, dir, cope, rand });
    } else {
      stairFlight({ length, topY, dir, half, groundAt, frame, builders, stone, rand });
    }
    let cut = length;
    for (let s = 0; s < length; s += 0.25) {
      const lz = dir * (half + s);
      if (yAt(s) - groundAt(...wallAt(frame, -landing, lz)) < 0.6) {
        cut = s;
        break;
      }
    }
    if (cut > 0.3) wallCollider(space, frame, -landing + 0.25, dir * (half + cut / 2), 0.32, cut / 2);
    wallDeck(frame, -landing / 2 + 0.45, middleZ, landing / 2 - 0.05, length / 2 + 0.05, middleY + (ramp ? 0.04 : -0.08), -dir * slope);
    dressFlight(item, side, city, look, rand);
  }

  function buildGateTowers(item, gate, { SB: builders, gb: builder, sp: space }, { stone, cope, roof }) {
    const { F: frame, yT: topY } = item;
    const { depth, towerWidth, towerHeight, crenellated, roofHeight = 1.6 } = gate;
    builders.stone.tv = topY;
    for (const sg of [-1, 1]) {
      const lz = sg * (passageHalf + towerWidth / 2);
      wallBox(builders.stone, frame, depth / 2, topY - 0.3, lz, depth, towerHeight + 0.3 - SUNK, towerWidth, dim(stone, 1.02));
      wallCollider(space, frame, depth / 2, lz, depth / 2, towerWidth / 2);
      wallBox(builders.stone, frame, depth / 2, topY - 0.3, lz, depth + 0.2, 0.9, towerWidth + 0.2, dim(stone, 0.86));
      wallBox(builders.stone, frame, depth / 2, topY + towerHeight - 0.4, lz, depth + 0.3, 0.4, towerWidth + 0.3, cope);
      for (let yy = 4.0; yy < towerHeight - 2; yy += 3.6) {
        wallBox(builder, frame, -0.02, topY + yy, lz, 0.05, 1.1, 0.18, shadow);
        wallBox(builder, frame, depth + 0.02, topY + yy, lz, 0.05, 1.1, 0.18, shadow);
      }
      if (towerHeight > 10)
        wallBox(builders.stone, frame, depth / 2, topY + towerHeight - 3.4, lz, depth + 0.16, 0.22, towerWidth + 0.16, cope);
      if (crenellated) {
        for (const lx of [0.3, depth - 0.3])
          for (let m = 0; m < 3; m++)
            wallBox(builders.stone, frame, lx, topY + towerHeight, lz + (m - 1) * (towerWidth / 3), 0.6, 0.95, towerWidth / 3 - 0.45, cope);
        for (let m = 1; m < Math.round(depth / 1.6); m++)
          for (const e of [-1, 1])
            wallBox(
              builders.stone,
              frame,
              (m * depth) / Math.round(depth / 1.6),
              topY + towerHeight,
              lz + e * (towerWidth / 2 - 0.3),
              0.7,
              0.95,
              0.6,
              cope,
            );
      } else wallAdd(builder, shapes.pyr, frame, depth / 2, topY + towerHeight, lz, depth + 0.5, roofHeight, towerWidth + 0.5, roof);
    }
  }

  function buildGateArch(item, gate, { SB: builders, gb: builder }, { stone, cope }) {
    const { F: frame } = item;
    const { depth, springY, spanTop, tablet } = gate;
    const radius = passageHalf;
    for (const lx of [0.45, depth - 0.45]) {
      for (let k = 0; k < 11; k++) {
        const lz = -passageHalf + (k + 0.5) * ((2 * passageHalf) / 11);
        const hh = springY + Math.sqrt(Math.max(0, radius * radius - lz * lz));
        wallBox(builders.stone, frame, lx, hh, lz, 0.9, spanTop - hh, (2 * passageHalf) / 11 + 0.02, dim(stone, 1.01));
      }
      for (let k = 0; k <= 8; k++) {
        const t = (Math.PI * k) / 8;
        wallBox(builders.stone, frame, lx, springY + radius * Math.sin(t), radius * Math.cos(t), 0.96, 0.5, 0.82, cope, Math.PI / 2 - t);
      }
      for (const sg of [-1, 1]) wallBox(builders.stone, frame, lx, springY - 0.25, sg * (passageHalf + 0.05), 1.0, 0.28, 0.5, cope);
    }
    wallBox(
      builders.stone,
      frame,
      depth / 2,
      springY + radius - 0.05,
      0,
      depth - 1.7,
      spanTop - springY - radius + 0.05,
      2 * passageHalf,
      dim(stone, 0.9),
    );
    wallBox(builders.stone, frame, depth / 2, spanTop, 0, depth + 0.3, 0.4, 2 * passageHalf + 0.2, cope);
    if (tablet) {
      wallBox(builders.stone, frame, -0.06, springY + radius + 0.35, 0, 0.12, 0.8, 1.6, dim(stone, 1.2));
      wallBox(builder, frame, -0.13, springY + radius + 0.5, 0, 0.03, 0.5, 1.2, dim(stone, 0.75));
    }
  }

  function buildGateLeaves(item, gate, { SB: builders }, { cope }, rand) {
    const { F: frame, yT } = item;
    const { depth: gateDepth, spanTop: ysp } = gate;
    for (const sg of [-1, 1]) {
      const lz = sg * (passageHalf - 0.12);
      wallBox(builders.wood, frame, 2.1, yT, lz, 2.2, 4.55, 0.14, color(0x4a3626, 0.1, rand));
      for (const yy of [0.5, 2.2, 3.9]) wallBox(builders.cloth, frame, 2.1, yT + yy, lz - sg * 0.085, 2.1, 0.12, 0.03, iron);
      wallBox(builders.wood, frame, 2.1, yT + 4.55, lz, 2.2, 0.2, 0.2, color(0x3a2a1e, 0.1, rand));
    }
    for (let m = 0; m < 2 * Math.round(gateDepth / 1.6); m++)
      wallBox(
        builders.stone,
        frame,
        ((m + 0.5) * gateDepth) / (2 * Math.round(gateDepth / 1.6)),
        ysp + 0.4,
        -passageHalf + 0.3,
        0.55,
        m % 2 ? 0 : 0.8,
        0.5,
        cope,
      );
  }

  function buildGatehouse(item, gate, city, { stone, roof }, rand) {
    const { SB: builders, gb: builder } = city;
    const { F: frame, yT: topY, half } = item;
    const { depth: dB, springY: yc, spanTop: ysp } = gate;
    const R = passageHalf;
    for (let lz = -passageHalf + 0.2; lz < passageHalf - 0.1; lz += 0.36) {
      wallBox(builders.cloth, frame, 1.25, topY + 4.25, lz, 0.09, yc + R - topY - 4.2, 0.09, iron);
      wallAdd(builders.cloth, shapes.cone6, frame, 1.25, topY + 4.27, lz, 0.1, 0.32, 0.1, iron, 0, Math.PI);
    }
    for (const yy of [4.45, 4.95]) wallBox(builders.cloth, frame, 1.25, topY + yy, 0, 0.08, 0.08, 2 * passageHalf - 0.2, iron);
    wallBox(builders.stone, frame, dB / 2, ysp + 0.4, 0, dB - 0.4, 3.0, 2 * passageHalf, dim(stone, 1.0));
    wallAdd(builder, shapes.prism, frame, dB / 2, ysp + 3.4, 0, dB + 0.2, 2.0, 2 * passageHalf + 0.3, roof);
    for (const lx of [-0.0, dB - 0.4])
      for (const lz of [-1.1, 0, 1.1]) wallBox(builder, frame, lx + (lx > 0 ? 0.42 : -0.02), ysp + 1.3, lz, 0.05, 1.0, 0.16, shadow);
    for (const sg of [-1, 1]) {
      const [x, z] = wallAt(frame, -0.75, sg * (half - 0.7));
      onBrazier(city, x, topY, z, frame.ry - Math.PI / 2, rand);
    }
  }

  function buildGate(q, gateSpec, city, look, rand) {
    const gate = {
      ...gateSpec,
      springY: q.yT + ARCH_SPRING,
      spanTop: q.yT + (gateSpec.spanHeight ?? gateSpec.towerHeight) - 0.4,
    };
    buildGateTowers(q, gate, city, look);
    buildGateArch(q, gate, city, look);
    if (gateSpec.closing === 'leaves') buildGateLeaves(q, gate, city, look, rand);
    if (gateSpec.closing === 'gatehouse') buildGatehouse(q, gate, city, look, rand);
  }

  function buildLandings(items, gateSpecFor, city, look, rand) {
    for (const q of items) {
      buildLanding(q, city, look);
      for (const sd of q.sides) buildFlight(q, sd, city, look, rand);
      if (q.kind !== 'gate') continue;
      buildGate(q, gateSpecFor(q), city, look, rand);
      for (const sg of [-1, 1]) {
        const [x, z] = wallAt(q.F, -landing + 0.6, sg * (q.half - 0.4));
        city.lamp(x, z, q.yT);
      }
    }
  }

  return {
    buildLanding,
    buildFlight,
    dressFlight,
    buildGateTowers,
    buildGateArch,
    buildGateLeaves,
    buildGatehouse,
    buildGate,
    buildLandings,
  };
}
