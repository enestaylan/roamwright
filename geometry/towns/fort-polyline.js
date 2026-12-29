/**
 * Polyline landward curtain wall with square pyramid-roofed corner towers, partially dismantled stretches, twin-tower
 * gatehouses with corbelled fighting chambers, raised portcullises and folded timber leaves, plus arched grated
 * culverts where streams pass under the wall. Builds on `wall-runs.js` (`wallRun`) and `fort-parts.js` (`wallGateFrames`).
 * Worker-safe.
 *
 * ```js
 * const { wallRun, markWall } = createWallRuns({ ground: groundAt }),
 *   wall = [[-80, -40], [80, -40], [80, 60]];
 * buildPolylineWall({ wall, rawGates: [{ id: 'south', x: 0, z: -40 }], ground: groundAt, rng: mulberry32(7), stone: into, wood: into, wallRun, markWall, shapes: createUnitShapes() });
 * ```
 *
 * @level place
 * @need a town wall along any line, with corner towers and gates where the roads come in
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { C as defaultColor, TRS as defaultTransform } from '../builder/primitives.js';
import { wallGateFrames } from './fort-parts.js';

const DEFAULT_GATE_HALF = 6.5; // half-length of a twin-tower gatehouse along the curtain in metres
const DEFAULT_DARK = [0.02, 0.018, 0.016];

/**
 * Adds arched, iron-grated drainage culverts where stream endpoints meet a polyline curtain wall.
 * @param {object} options - Wall polyline, streams, ground sampler and builders.
 * @param {Array<[number, number]>} options.wall - Ordered curtain vertices `[x, z]` in metres.
 * @param {Array<{ kind?: string, pts: Array<[number, number]> }>} options.streams - Waterways; those with `kind === 'stream'` are checked.
 * @param {(x: number, z: number) => number} options.ground - Ground height function in metres.
 * @param {object} options.stone - Masonry geometry builder (`GeometryBuilder`).
 * @param {() => number[]} options.wallColor - Returns a linear RGB stone colour `[r, g, b]`.
 * @param {object} options.shapes - Unit shapes (`{ cyl6, box }`).
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {number[]} [options.dark] - Linear RGB colour of dark recessed openings.
 * @returns {void}
 */
export function buildWallCulverts({ wall, streams, ground, stone, wallColor, shapes, transform = defaultTransform, dark = DEFAULT_DARK }) {
  for (const stream of streams) {
    if (stream.kind !== 'stream') continue;
    const [ex, ez] = stream.pts[stream.pts.length - 1];
    for (let i = 0; i < wall.length - 1; i++) {
      const [ax, az] = wall[i];
      const [bx, bz] = wall[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / L;
      const uz = (bz - az) / L;
      const t = Math.max(0, Math.min(L, (ex - ax) * ux + (ez - az) * uz));
      const px = ax + ux * t;
      const pz = az + uz * t;
      if (Math.hypot(ex - px, ez - pz) > 12) continue;
      const nx = uz;
      const nz = -ux;
      const rot = Math.atan2(-uz, ux);
      const fx = px + nx * 1.15;
      const fz = pz + nz * 1.15;
      const y = Math.min(ground(fx + nx * 2, fz + nz * 2), ground(px, pz)) - 0.4;
      const HALF_WIDTH = 2.1;
      const HEIGHT = 2.6;
      stone.tv = y;
      stone.box(fx, y, fz, HALF_WIDTH * 2, HEIGHT, 0.12, dark, rot);
      for (let k = -4; k <= 4; k++)
        stone.add(
          shapes.cyl6,
          [0.05, 0.045, 0.04],
          transform(fx + nx * 0.12 + ux * k * 0.48, y, fz + nz * 0.12 + uz * k * 0.48, 0.09, HEIGHT, 0.09),
        );
      stone.box(fx + nx * 0.12, y + HEIGHT * 0.55, fz + nz * 0.12, HALF_WIDTH * 2, 0.1, 0.1, [0.05, 0.045, 0.04], rot);
      for (let k = 0; k <= 8; k++) {
        const a = (k / 8) * Math.PI;
        const ox = Math.cos(a) * (HALF_WIDTH + 0.35);
        const oy = Math.sin(a) * 1.1;
        stone.add(
          shapes.box,
          dim(wallColor(), 1.12),
          transform(fx + nx * 0.2 + ux * ox, y + HEIGHT - 0.6 + oy, fz + nz * 0.2 + uz * ox, 0.7, 0.55, 0.4, rot, 0, a - Math.PI / 2),
        );
      }
      for (const s of [-1, 1])
        stone.box(
          fx + nx * 0.25 + ux * s * (HALF_WIDTH + 0.35),
          y - 0.5,
          fz + nz * 0.25 + uz * s * (HALF_WIDTH + 0.35),
          0.7,
          HEIGHT,
          0.5,
          dim(wallColor(), 1.05),
          rot,
        );
      break;
    }
  }
}

// A gate through the wall: a tower on each side with its lamp, and between them the wall over the way, its battlements, the raised
// portcullis and the open leaves.
function wallGate({ gate, gateHalf, tower, lamp, ground, wallColor, stone, dark, wood, color, rng }) {
  const x1 = gate.x - gate.ux * gateHalf;
  const z1 = gate.z - gate.uz * gateHalf;
  const x2 = gate.x + gate.ux * gateHalf;
  const z2 = gate.z + gate.uz * gateHalf;
  for (const [px, pz] of [
    [x1, z1],
    [x2, z2],
  ]) {
    tower(px, pz, 5, 12.5, Math.atan2(-gate.uz, gate.ux));
    lamp(px - gate.nx * 3.5, pz - gate.nz * 3.5);
  }
  const gx = gate.x;
  const gz = gate.z;
  const gy = ground(gx, gz);
  const L = gateHalf * 2;
  const ux = gate.ux;
  const uz = gate.uz;
  const rot = Math.atan2(-uz, ux);
  const nx = -uz;
  const nz = ux;
  const wallTint = wallColor();
  const span = L - 5;
  stone.tv = gy;
  stone.box(gx, gy + 5.4, gz, span + 0.6, 4.4, 4.6, wallTint, rot);
  stone.box(gx, gy + 5.15, gz, span + 0.6, 0.3, 4.9, dim(wallTint, 0.85), rot);
  for (const sg of [-1, 1]) {
    const merlonCount = Math.round(span / 1.3);
    for (let k = 0; k < merlonCount; k++) {
      const t = ((k + 0.5) * span) / merlonCount - span / 2;
      stone.box(gx + ux * t + nx * sg * 2.45, gy + 9.8, gz + uz * t + nz * sg * 2.45, 0.7, 0.85, 0.42, wallTint, rot);
      stone.box(gx + ux * t + nx * sg * 2.42, gy + 8.85, gz + uz * t + nz * sg * 2.42, 0.36, 0.5, 0.5, dim(wallTint, 0.8), rot);
    }
    stone.box(gx + nx * sg * 2.33, gy + 6.6, gz + nz * sg * 2.33, 0.6, 1.3, 0.05, dark, rot);
  }
  for (let k = -6; k <= 6; k++)
    wood.box(gx + ux * k * 0.6 + nx * 1.1, gy + 4.25, gz + uz * k * 0.6 + nz * 1.1, 0.09, 1.0, 0.09, [0.03, 0.028, 0.026], rot);
  wood.box(gx + nx * 1.1, gy + 4.4, gz + nz * 1.1, span, 0.1, 0.1, [0.03, 0.028, 0.026], rot);
  for (const sg of [-1, 1])
    wood.box(
      gx + ux * sg * (span / 2 - 0.15) - nx * 0.6,
      gy - 0.1,
      gz + uz * sg * (span / 2 - 0.15) - nz * 0.6,
      0.18,
      4.6,
      span / 2 - 0.2,
      color(0x3a2c20, 0.15, rng),
      rot,
    );
}

/**
 * Builds a polyline landward curtain wall with corner towers, optional dismantled/lowered stretches, twin-tower
 * gatehouses with corbelled fighting chambers, raised portcullises and timber doors, and arched stream culverts.
 * @param {object} options - Wall layout, ground, builders, shapes, and world hooks.
 * @param {Array<[number, number]>} options.wall - Ordered curtain vertices `[x, z]` in metres.
 * @param {Array<object>} [options.gates] - Pre-projected gate frames (`wallGateFrames`), or raw gates if `rawGates` is passed.
 * @param {Array<object>} [options.streams=[]] - Streams for culvert placement (`buildWallCulverts`).
 * @param {(x: number, z: number) => number} options.ground - Ground height function in metres.
 * @param {() => number} options.rng - Seeded random generator.
 * @param {object} options.stone - Masonry geometry builder (`GeometryBuilder`).
 * @param {object} options.wood - Timber/iron gate geometry builder (`GeometryBuilder`).
 * @param {object} [options.space] - Space object passed to colliders and marks.
 * @param {(x: number, z: number) => void} [options.lamp] - Lamp placement callback flanking gate towers.
 * @param {number} [options.roofHex=0x808d9a] - Hex roof colour for pyramid tower caps.
 * @param {number} [options.stoneHex=0x8f8776] - Base hex stone colour for wall and towers.
 * @param {Function} options.wallRun - Straight wall-run builder (`createWallRuns().wallRun`).
 * @param {Function} [options.addBox] - Box collider hook.
 * @param {Function} [options.markWall] - Wall footprint map-mark hook.
 * @param {object} options.shapes - Unit shapes (`{ pyr, cyl6, box }`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {number} [options.gateHalf=6.5] - Half-length of each twin-tower gatehouse along the curtain in metres.
 * @returns {{ gates: Array<object> }} Resolved gate frames.
 */
export function buildPolylineWall({
  wall,
  gates: givenGates,
  rawGates = [],
  streams = [],
  ground,
  rng,
  stone,
  wood,
  space = null,
  lamp = () => {},
  roofHex = 0x808d9a,
  stoneHex = 0x8f8776,
  wallRun,
  addBox = () => {},
  markWall = () => {},
  shapes,
  color = defaultColor,
  transform = defaultTransform,
  gateHalf = DEFAULT_GATE_HALF,
}) {
  const gates = givenGates ?? wallGateFrames(wall, rawGates);
  const wallColor = () => color(stoneHex, 0.08, rng);
  const dark = DEFAULT_DARK;

  const tower = (px, pz, width, height, ry) => {
    const ty = ground(px, pz);
    const wc = wallColor();
    stone.tv = ty;
    stone.box(px, ty - 1.5, pz, width, height, width, wc, ry);
    stone.add(shapes.pyr, color(roofHex), transform(px, ty + height - 1.5, pz, width + 1, 3.4, width + 1, ry));
    if (space) {
      addBox(space, px, pz, width / 2, width / 2, ry);
      markWall(space, px, pz, width / 2, width / 2, ry);
    }
    stone.box(px, ty - 1.5, pz, width + 0.7, 2.2, width + 0.7, dim(wc, 0.85), ry);
    stone.box(px, ty + height - 2.6, pz, width + 0.6, 0.5, width + 0.6, dim(wc, 0.9), ry);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + ry;
      const cx = Math.cos(a);
      const sz = -Math.sin(a);
      for (const hh of [3.5, height * 0.58])
        stone.box(
          px + cx * (width / 2 + 0.02),
          ty + hh,
          pz + sz * (width / 2 + 0.02),
          Math.abs(cx) > 0.5 ? 0.06 : 0.22,
          1.2,
          Math.abs(sz) > 0.5 ? 0.06 : 0.22,
          dark,
          ry,
        );
    }
  };

  for (let i = 0; i < wall.length - 1; i++) {
    const [ax, az] = wall[i];
    const [bx, bz] = wall[i + 1];
    const length = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / length;
    const uz = (bz - az) / length;
    const ry = Math.atan2(-uz, ux);
    const cuts = gates
      .filter(g => g.leg === i)
      .map(g => g.t)
      .sort((p, q) => p - q);
    const spans = [];
    let s0 = 3.2;
    for (const t of cuts) {
      if (t - gateHalf > s0) spans.push([s0, t - gateHalf]);
      s0 = t + gateHalf;
    }
    if (length - 3.2 > s0) spans.push([s0, length - 3.2]);
    for (const [p0, p1] of spans) {
      const n = Math.max(1, Math.round((p1 - p0) / 11));
      for (let k = 0; k < n; k++) {
        const t0 = p0 + ((p1 - p0) * k) / n;
        const t1 = p0 + ((p1 - p0) * (k + 1)) / n;
        const chance = rng();
        const end = k === 0 || k === n - 1;
        if (chance < 0.13 && !end) continue; // dismantled gap
        wallRun(
          stone,
          space,
          ax + ux * t0,
          az + uz * t0,
          ax + ux * t1,
          az + uz * t1,
          chance < 0.3 && !end ? 2.5 + rng() * 2 : 6 + rng() * 1.6,
          2.2,
          wallColor(),
        );
      }
    }
    if (!gates.some(g => Math.hypot(g.x - ax, g.z - az) < 14)) tower(ax, az, 6, 12.5, ry);
    if (i === wall.length - 2 && !gates.some(g => Math.hypot(g.x - bx, g.z - bz) < 14)) tower(bx, bz, 6, 12.5, ry);
  }

  for (const gate of gates) {
    wallGate({ gate, gateHalf, tower, lamp, ground, wallColor, stone, dark, wood, color, rng });
  }

  buildWallCulverts({ wall, streams, ground, stone, wallColor, shapes, transform, dark });
  return { gates };
}
