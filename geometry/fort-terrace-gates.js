/**
 * Terraced retaining-wall landings, stepped cart ramps, masonry stair flights, buttressed flight side walls, and
 * twin-towered terrace gatehouses (open arches with tablets, timber-leafed gates, or spiked-portcullis watch
 * gatehouses). Worker-safe.
 * @module
 */

import { dim } from '../math/color.js';
import { createHash } from '../math/random.js';
import { lerp } from '../math/scalar.js';
import { C as defaultColor } from './primitives.js';
import { sampleSurface } from './sampled-surface.js';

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
  const LD = landingDepth;

  function buildLanding(q, { Y, SB, sp }, { stone, cope }) {
    const { F, yT, half: h } = q;
    const gL = Y(F.x - LD / 2, F.z);
    SB.stone.tv = gL;
    wallBox(SB.stone, F, -LD / 2 + 0.3, gL - 1.2, 0, LD + 0.6, yT - gL + 1.2, h * 2, dim(stone, 0.97));
    wallBox(SB.stone, F, -LD + 0.25, yT, 0, 0.5, 1.0, h * 2, dim(stone, 1.04));
    wallBox(SB.stone, F, -LD + 0.25, yT + 1.0, 0, 0.66, 0.13, h * 2 + 0.06, cope);
    wallCollider(sp, F, -LD + 0.25, 0, 0.35, h);
    wallDeck(F, -LD / 2 + 0.5, 0, LD / 2, h, yT);
    if (q.kind === 'stair') {
      const e = -q.sides[0].dir;
      wallBox(SB.stone, F, -LD / 2, yT, e * (h - 0.25), LD, 1.0, 0.5, dim(stone, 1.04));
      wallBox(SB.stone, F, -LD / 2, yT + 1.0, e * (h - 0.25), LD + 0.06, 0.13, 0.66, cope);
      wallCollider(sp, F, -LD / 2, e * (h - 0.25), LD / 2, 0.35);
    }
  }

  function dressFlight(q, sd, { Y, SB, sp, lamp }, { stone, cope, plinth }, rand) {
    const { F, yT, half: h } = q;
    const { dir, len: L } = sd;
    const sl = sd.type === 'ramp' ? rampRise : stairRise;
    const ang = Math.atan(sl);
    const yAt = s => yT - sl * s;
    const footAt = s => Y(...wallAt(F, -LD - 0.4, dir * (h + s)));
    SB.stone.tv = footAt(L);
    wallBox(SB.stone, F, -LD, yAt(L / 2) - 0.32, dir * (h + L / 2), 0.2, 0.24, L / Math.cos(ang) + 0.1, cope, dir * ang);
    const bays = Math.max(1, Math.round(L / FLIGHT_BAY));
    const bay = L / bays;
    for (let k = 0; k < bays; k++) {
      const s = (k + 0.5) * bay;
      const g = footAt(s);
      const lz = dir * (h + s);
      if (yAt(s) - g < 0.9) continue;
      wallBox(SB.stone, F, -LD - 0.1, g - 0.6, lz, 0.32, 1.05, bay + 0.04, dim(plinth, 0.94 + 0.12 * rand()));
      const s0 = k * bay;
      if (k === 0 || yAt(s0) - footAt(s0) < 2.6) continue;
      const top = yAt(s0) - 1.0;
      const bz = dir * (h + s0);
      wallBox(SB.stone, F, -LD - 0.35, footAt(s0) - 0.5, bz, 0.72, top - footAt(s0) + 0.5, 0.9, dim(stone, 0.96));
      wallAdd(SB.stone, shapes.prism, F, -LD, top, bz, 1.44, 0.6, 0.9, dim(stone, 0.96));
      wallCollider(sp, F, -LD - 0.36, bz, 0.42, 0.5);
    }
    const [fx, fz] = wallAt(F, -LD - 0.7, dir * (h + L - 0.5));
    lamp(fx, fz);
    if (L > FLIGHT_LAMP_LONG) {
      const [px, pz] = wallAt(F, -LD + 0.25, dir * (h + L / 2));
      lamp(px, pz, yAt(L / 2) + 1.17);
    }
  }

  function buildFlight(q, sd, city, look, rand) {
    const { Y, SB, sp } = city;
    const { stone, cope } = look;
    const { F, yT, half: h } = q;
    const dir = sd.dir;
    const L = sd.len;
    const ramp = sd.type === 'ramp';
    const sl = ramp ? rampRise : stairRise;
    const ang = Math.atan(sl);
    const lm = dir * (h + L / 2);
    const yAt = s => yT - sl * s;
    const lzAt = u => (dir < 0 ? -(h + L * (1 - u)) : h + L * u);
    SB.stone.tv = Y(F.x - LD, F.z + dir * (h + L));
    sampleSurface(
      SB.stone,
      Math.max(2, Math.ceil(L / 2)),
      1,
      (u, v) => {
        const lz = lzAt(u);
        const [x, z] = wallAt(F, -LD, lz);
        return [x, lerp(Y(x, z) - 1.0, yAt(Math.abs(lz) - h) + (ramp ? 0.04 : 0.12), v), z];
      },
      dim(stone, 0.95),
      { flip: true },
    );
    const ym = yAt(L / 2);
    wallBox(SB.stone, F, -LD + 0.25, ym + 0.04, lm, 0.5, 0.98, L / Math.cos(ang) + 0.1, dim(stone, 1.04), dir * ang);
    wallBox(
      SB.stone,
      F,
      -LD + 0.25,
      ym + 0.04 + Math.cos(dir * ang) * 0.98,
      lm + Math.sin(dir * ang) * 0.98,
      0.66,
      0.13,
      L / Math.cos(ang) + 0.16,
      cope,
      dir * ang,
    );
    if (ramp) {
      sampleSurface(
        SB.stone,
        Math.max(2, Math.ceil(L / 0.55)),
        2,
        (u, v) => {
          const lz = lzAt(u);
          const [x, z] = wallAt(F, lerp(-LD + 0.45, 0.6, v), lz);
          return [x, yAt(Math.abs(lz) - h) + 0.04, z];
        },
        (u, v) => dim(color(0x8a8274), 0.88 + 0.14 * hash((u * 200) | 0, (v * 2) | 0, 831)),
        { flip: true },
      );
      for (let s = RAMP_TREAD; s < L - 0.4; s += RAMP_TREAD)
        wallBox(SB.stone, F, -LD / 2 + 0.37, yAt(s) - 0.12, dir * (h + s), LD - 0.15, 0.26, 0.34, dim(cope, 0.86 + 0.1 * rand()));
    } else {
      const n = Math.ceil(L / STEP_DEEP);
      for (let k = 0; k < n; k++) {
        const s0 = k * STEP_DEEP;
        const yt = yT - STEP_HIGH * (k + 1);
        const lz = dir * (h + s0 + 0.15);
        const gg = Y(...wallAt(F, -LD / 2, lz));
        if (yt < gg - 0.1) break;
        wallBox(SB.stone, F, -LD / 2 + 0.52, gg - 0.4, lz, LD + 0.15, yt - gg + 0.4, 0.31, dim(stone, 0.9 + 0.12 * rand()));
        wallBox(SB.stone, F, -LD / 2 + 0.52, yt - 0.05, dir * (h + s0 + 0.03), LD + 0.15, 0.06, 0.07, dim(stone, 0.72));
      }
    }
    let cut = L;
    for (let s = 0; s < L; s += 0.25) {
      const lz = dir * (h + s);
      if (yAt(s) - Y(...wallAt(F, -LD, lz)) < 0.6) {
        cut = s;
        break;
      }
    }
    if (cut > 0.3) wallCollider(sp, F, -LD + 0.25, dir * (h + cut / 2), 0.32, cut / 2);
    wallDeck(F, -LD / 2 + 0.45, lm, LD / 2 - 0.05, L / 2 + 0.05, ym + (ramp ? 0.04 : -0.08), -dir * sl);
    dressFlight(q, sd, city, look, rand);
  }

  function buildGateTowers(q, gate, { SB, gb, sp }, { stone, cope, roof }) {
    const { F, yT } = q;
    const { depth: dB, towerWidth: tw, towerHeight: th, crenellated, roofHeight = 1.6 } = gate;
    SB.stone.tv = yT;
    for (const sg of [-1, 1]) {
      const lz = sg * (passageHalf + tw / 2);
      wallBox(SB.stone, F, dB / 2, yT - 0.3, lz, dB, th + 0.3, tw, dim(stone, 1.02));
      wallCollider(sp, F, dB / 2, lz, dB / 2, tw / 2);
      wallBox(SB.stone, F, dB / 2, yT - 0.3, lz, dB + 0.2, 0.9, tw + 0.2, dim(stone, 0.86));
      wallBox(SB.stone, F, dB / 2, yT + th - 0.4, lz, dB + 0.3, 0.4, tw + 0.3, cope);
      for (let yy = 4.0; yy < th - 2; yy += 3.6) {
        wallBox(gb, F, -0.02, yT + yy, lz, 0.05, 1.1, 0.18, shadow);
        wallBox(gb, F, dB + 0.02, yT + yy, lz, 0.05, 1.1, 0.18, shadow);
      }
      if (th > 10) wallBox(SB.stone, F, dB / 2, yT + th - 3.4, lz, dB + 0.16, 0.22, tw + 0.16, cope);
      if (crenellated) {
        for (const lx of [0.3, dB - 0.3])
          for (let m = 0; m < 3; m++) wallBox(SB.stone, F, lx, yT + th, lz + (m - 1) * (tw / 3), 0.6, 0.95, tw / 3 - 0.45, cope);
        for (let m = 1; m < Math.round(dB / 1.6); m++)
          for (const e of [-1, 1])
            wallBox(SB.stone, F, (m * dB) / Math.round(dB / 1.6), yT + th, lz + e * (tw / 2 - 0.3), 0.7, 0.95, 0.6, cope);
      } else wallAdd(gb, shapes.pyr, F, dB / 2, yT + th, lz, dB + 0.5, roofHeight, tw + 0.5, roof);
    }
  }

  function buildGateArch(q, gate, { SB, gb }, { stone, cope }) {
    const { F } = q;
    const { depth: dB, springY: yc, spanTop: ysp, tablet } = gate;
    const R = passageHalf;
    for (const lx of [0.45, dB - 0.45]) {
      for (let k = 0; k < 11; k++) {
        const lz = -passageHalf + (k + 0.5) * ((2 * passageHalf) / 11);
        const hh = yc + Math.sqrt(Math.max(0, R * R - lz * lz));
        wallBox(SB.stone, F, lx, hh, lz, 0.9, ysp - hh, (2 * passageHalf) / 11 + 0.02, dim(stone, 1.01));
      }
      for (let k = 0; k <= 8; k++) {
        const t = (Math.PI * k) / 8;
        wallBox(SB.stone, F, lx, yc + R * Math.sin(t), R * Math.cos(t), 0.96, 0.5, 0.82, cope, Math.PI / 2 - t);
      }
      for (const sg of [-1, 1]) wallBox(SB.stone, F, lx, yc - 0.25, sg * (passageHalf + 0.05), 1.0, 0.28, 0.5, cope);
    }
    wallBox(SB.stone, F, dB / 2, yc + R - 0.05, 0, dB - 1.7, ysp - yc - R + 0.05, 2 * passageHalf, dim(stone, 0.9));
    wallBox(SB.stone, F, dB / 2, ysp, 0, dB + 0.3, 0.4, 2 * passageHalf + 0.2, cope);
    if (tablet) {
      wallBox(SB.stone, F, -0.06, yc + R + 0.35, 0, 0.12, 0.8, 1.6, dim(stone, 1.2));
      wallBox(gb, F, -0.13, yc + R + 0.5, 0, 0.03, 0.5, 1.2, dim(stone, 0.75));
    }
  }

  function buildGateLeaves(q, gate, { SB }, { cope }, rand) {
    const { F, yT } = q;
    const { depth: dB, spanTop: ysp } = gate;
    for (const sg of [-1, 1]) {
      const lz = sg * (passageHalf - 0.12);
      wallBox(SB.wood, F, 2.1, yT, lz, 2.2, 4.55, 0.14, color(0x4a3626, 0.1, rand));
      for (const yy of [0.5, 2.2, 3.9]) wallBox(SB.cloth, F, 2.1, yT + yy, lz - sg * 0.085, 2.1, 0.12, 0.03, iron);
      wallBox(SB.wood, F, 2.1, yT + 4.55, lz, 2.2, 0.2, 0.2, color(0x3a2a1e, 0.1, rand));
    }
    for (let m = 0; m < 2 * Math.round(dB / 1.6); m++)
      wallBox(SB.stone, F, ((m + 0.5) * dB) / (2 * Math.round(dB / 1.6)), ysp + 0.4, -passageHalf + 0.3, 0.55, m % 2 ? 0 : 0.8, 0.5, cope);
  }

  function buildGatehouse(q, gate, city, { stone, roof }, rand) {
    const { SB, gb } = city;
    const { F, yT, half: h } = q;
    const { depth: dB, springY: yc, spanTop: ysp } = gate;
    const R = passageHalf;
    for (let lz = -passageHalf + 0.2; lz < passageHalf - 0.1; lz += 0.36) {
      wallBox(SB.cloth, F, 1.25, yT + 4.25, lz, 0.09, yc + R - yT - 4.2, 0.09, iron);
      wallAdd(SB.cloth, shapes.cone6, F, 1.25, yT + 4.27, lz, 0.1, 0.32, 0.1, iron, 0, Math.PI);
    }
    for (const yy of [4.45, 4.95]) wallBox(SB.cloth, F, 1.25, yT + yy, 0, 0.08, 0.08, 2 * passageHalf - 0.2, iron);
    wallBox(SB.stone, F, dB / 2, ysp + 0.4, 0, dB - 0.4, 3.0, 2 * passageHalf, dim(stone, 1.0));
    wallAdd(gb, shapes.prism, F, dB / 2, ysp + 3.4, 0, dB + 0.2, 2.0, 2 * passageHalf + 0.3, roof);
    for (const lx of [-0.0, dB - 0.4])
      for (const lz of [-1.1, 0, 1.1]) wallBox(gb, F, lx + (lx > 0 ? 0.42 : -0.02), ysp + 1.3, lz, 0.05, 1.0, 0.16, shadow);
    for (const sg of [-1, 1]) {
      const [x, z] = wallAt(F, -0.75, sg * (h - 0.7));
      onBrazier(city, x, yT, z, F.ry - Math.PI / 2, rand);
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
        const [x, z] = wallAt(q.F, -LD + 0.6, sg * (q.half - 0.4));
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
