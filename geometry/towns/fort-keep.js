/**
 * Cliffside and coastal fortress architecture: a flagged curtain wall-walk with pierced and weathered merlons over a
 * corbel table, a buttressed keep citadel with an arched iron-strapped oak doorway and roof tower, and flared cylindrical
 * flanking towers with corbel rings, multi-level slits, and optional conical roofs. Worker-safe.
 *
 * ```js
 * const keep = { stone: into, iron: into, masonry: () => [0.2, 0.19, 0.17] };
 * buildKeepTowers(keep, [{ x: 0, z: 0, radius: 6.5, y0: 0, y1: 40, roof: true }], { shapes: createUnitShapes() });
 * ```
 *
 * @level place
 * @need a castle on a cliff, with its keep and flared towers
 * @module
 */

import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C as defaultColor, TRS as defaultTransform } from '../builder/primitives.js';

const OPENING = [0.012, 0.011, 0.01]; // recessed dark interior of arrow slits and doorways

/**
 * Adds a recessed arrow slit or narrow window surrounded by dressed jambs, lintel and sill facing local `+z` (rotated by `ry`).
 * @param {object} target - Builders and masonry palette `{ stone, masonry }`.
 * @param {number} x - The centre's X in metres.
 * @param {number} y - Sill Y in metres.
 * @param {number} z - Wall face Z in metres.
 * @param {object} options
 * @param {number} options.width - Opening width in metres.
 * @param {number} options.height - Opening height in metres.
 * @param {number} options.ry - Outward facing yaw in radians.
 * @param {number} [options.deep=0.06] - Surround projection depth in metres.
 * @returns {void}
 */
export function addDressedSlit(target, x, y, z, { width, height, ry, deep = 0.06 }) {
  const { stone, masonry } = target;
  const cs = Math.cos(ry);
  const sn = Math.sin(ry);
  const point = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
  let p = point(0, 0.012);
  stone.box(p[0], y, p[1], width, height, 0.03, OPENING, ry);
  for (const sg of [-1, 1]) {
    p = point(sg * (width / 2 + 0.1), deep / 2);
    stone.box(p[0], y - 0.1, p[1], 0.2, height + 0.2, deep, masonry(1.12), ry);
  }
  p = point(0, deep / 2);
  stone.box(p[0], y + height, p[1], width + 0.5, 0.2, deep + 0.02, masonry(1.15), ry);
  stone.box(p[0], y - 0.2, p[1], width + 0.56, 0.14, deep + 0.05, masonry(1.1), ry);
}

/**
 * Adds a parapet and crenellated merlon run along one cardinal edge (`axis = 0` along X at `offset` Z; `axis = 1` along
 * Z at `offset` X), with occasional weathered lower merlons drawn from `rng`.
 * @param {object} target - Builders and RNG `{ stone, rng, masonry }`.
 * @param {object} options
 * @param {number} options.start - Start coordinate along the run axis in metres.
 * @param {number} options.end - End coordinate along the run axis in metres.
 * @param {number} options.y - Base Y of the parapet in metres.
 * @param {number} options.offset - Perpendicular coordinate of the parapet centreline in metres.
 * @param {0 | 1} options.axis - Run axis (`0` along X, `1` along Z).
 * @returns {void}
 */
export function addCrenelRun(target, { start, end, y, offset, axis }) {
  const { stone, rng, masonry } = target;
  const n = Math.round((end - start) / 2.5);
  const point = (u, v) => (axis ? [offset + v, u] : [u, offset + v]);
  const size = (a, b) => (axis ? [b, a] : [a, b]);
  let p = point((start + end) / 2, 0);
  let s = size(end - start, 0.8);
  stone.box(p[0], y, p[1], s[0], 0.95, s[1], masonry(0.97));
  for (let i = 0; i < n; i++) {
    const u = start + ((i + 0.5) * (end - start)) / n;
    p = point(u, 0);
    s = size(1.5, 0.8);
    stone.box(p[0], y + 0.95, p[1], s[0], rng() < 0.07 ? 0.4 : 1.0, s[1], masonry());
  }
}

/**
 * Builds a fortress curtain wall and flagged wall-walk: coursed flagstones, breast wall with coping, loop-pierced
 * merlons (some broken with fallen rock), and a double-tiered corbel table below the parapet.
 * @param {object} target - Fortress context `{ walkY, stone, flags, rng, masonry }`.
 * @param {object} [options] - Unit shapes, transform and colour helper.
 * @param {object} options.shapes - Unit shapes (`{ rock }`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @returns {void}
 */
export function buildFlaggedWallWalk(target, { shapes, color = defaultColor, transform = defaultTransform }) {
  const { walkY, stone, flags, rng, masonry } = target;
  stone.box(0, 57, -0.4, 67, 12.93, 10.6, masonry(0.82));
  for (let r = 0; r < 8; r++) {
    const z0 = -4.9 + r * 1.125;
    let x = -33.5 - rng() * 0.7;
    while (x < 33.5) {
      const slabLength = Math.min(0.85 + rng() * 1.1, 33.5 - x);
      flags.box(
        x + slabLength / 2,
        69.93 + (rng() - 0.5) * 0.014,
        z0 + 0.5625,
        slabLength - 0.028,
        0.07,
        1.097,
        dim(color(0x6e695f, 0.12, rng), rng() < 0.08 ? 0.7 : 1),
      );
      x += slabLength;
    }
  }
  stone.box(0, walkY, 4.5, 67, 1.02, 0.8, masonry(0.95));
  stone.box(0, walkY + 1.02, 4.5, 67, 0.075, 0.95, masonry(1.1));
  for (let k = -13; k <= 12; k++) {
    const x = k * 2.5 + 1.25;
    const broken = rng() < 0.1 && (k < 0 || k > 4);
    const h = broken ? 0.35 + rng() * 0.25 : 0.88;
    const y0 = walkY + 1.095;
    if (k % 2 === 0 && !broken) {
      for (const sg of [-1, 1]) stone.box(x + sg * 0.375, y0, 4.5, 0.55, h, 0.8, masonry());
      stone.box(x, y0 + h - 0.2, 4.5, 0.2, 0.2, 0.8, masonry(0.9));
      stone.box(x, y0, 4.5, 0.2, 0.16, 0.8, masonry(0.9));
      stone.box(x, y0 + 0.16, 4.62, 0.2, h - 0.36, 0.5, OPENING);
    } else stone.box(x, y0, 4.5, 1.3, h, 0.8, masonry());
    if (!broken) stone.box(x, y0 + h, 4.5, 1.42, 0.09, 0.94, masonry(1.12));
    else stone.add(shapes.rock, masonry(0.9), transform(x + 0.3, y0 + h - 0.05, 4.45, 0.5, 0.3, 0.45, rng() * 3));
  }
  for (let x = -32.5; x <= 32.5; x += 1.25) {
    stone.box(x, walkY - 0.62, 5.06, 0.42, 0.62, 0.42, masonry(0.8));
    stone.box(x, walkY - 1.0, 4.98, 0.42, 0.4, 0.24, masonry(0.74));
  }
  stone.box(0, walkY - 0.02, 5.05, 67, 0.1, 0.46, masonry(0.9));
}

/**
 * Adds a recessed planked oak doorway under a voussoir round arch with iron hinge straps, ring handle, jambs, and two
 * threshold steps.
 * @param {object} target - Fortress context `{ walkY, stone, wood, iron, rng, masonry }`.
 * @param {object} options - Placement and unit shapes.
 * @param {object} options.shapes - Unit shapes (`{ cyl6 }`).
 * @param {number} [options.x=-10.375] - Door centre X in metres.
 * @param {number} [options.z=-4.9] - Wall face Z in metres.
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @returns {void}
 */
export function buildArchedKeepDoor(target, { shapes, x = -10.375, z = -4.9, color = defaultColor, transform = defaultTransform }) {
  const { walkY, stone, wood, iron, rng, masonry } = target;
  const y = walkY;
  stone.box(x, y, z + 0.02, 1.7, 2.3, 0.04, OPENING);
  stone.box(x, y + 2.3, z + 0.03, 1.7, 0.86, 0.06, masonry(0.6));
  wood.box(x, y + 0.3, z + 0.08, 1.56, 2.02, 0.1, color(0x241a12));
  for (let i = 0; i < 6; i++) wood.box(x - 0.65 + i * 0.26, y + 0.3, z + 0.14, 0.235, 2.0, 0.03, color(0x2c2016, 0.2, rng));
  for (const yy of [0.62, 1.3, 1.98]) iron.box(x, y + yy, z + 0.16, 1.5, 0.09, 0.025, [0.03, 0.03, 0.032]);
  iron.add(shapes.cyl6, [0.04, 0.04, 0.042], transform(x + 0.52, y + 1.3, z + 0.2, 0.16, 0.03, 0.16, 0, Math.PI / 2));
  for (const sg of [-1, 1]) stone.box(x + sg * 1.03, y, z + 0.14, 0.38, 2.3, 0.3, masonry(1.1));
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    stone.box(
      x + Math.cos(a) * 0.86,
      y + 2.3 + Math.sin(a) * 0.86,
      z + 0.14,
      0.36,
      0.36,
      0.3,
      masonry(i === 4 ? 1.2 : 1.08),
      0,
      0,
      a - Math.PI / 2,
    );
  }
  stone.box(x, y, z + 0.42, 2.7, 0.3, 0.6, masonry(0.88));
  stone.box(x, y, z + 0.9, 3.1, 0.15, 0.5, masonry(0.9));
}

/**
 * Builds the buttressed citadel block rising behind a wall-walk, its arched doorway, corbelled crenellations, square
 * roof keep tower, and yard-enclosing return walls.
 * @param {object} target - Fortress context `{ walkY, stone, wood, iron, rng, masonry }`.
 * @param {object} options - Unit shapes, colour and transform helpers.
 * @param {object} options.shapes - Unit shapes (`{ cyl6 }`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @returns {void}
 */
export function buildKeepCitadel(target, { shapes, color = defaultColor, transform = defaultTransform }) {
  const { walkY, stone, masonry } = target;
  stone.box(-5.75, 57, -17.45, 55.5, 28, 25.1, masonry(0.9));
  stone.box(27.75, 57, -6.6, 11.5, 25, 3.4, masonry(0.9));
  stone.box(-5.75, walkY, -4.72, 55.5, 1.1, 0.36, masonry(0.78));
  stone.box(-5.75, walkY + 1.1, -4.81, 55.5, 0.14, 0.18, masonry(0.95));
  stone.box(27.75, walkY, -4.76, 11.5, 0.9, 0.28, masonry(0.78));
  stone.box(-5.75, walkY + 10, -4.8, 55.5, 0.3, 0.2, masonry(1.05));
  for (let i = 0; i < 7; i++) {
    const x = -31 + i * 8.25;
    stone.box(x, walkY, -4.62, 1.3, 9.2, 0.56, masonry(0.96));
    stone.box(x, walkY + 9.2, -4.71, 1.3, 0.45, 0.38, masonry(1.04));
    stone.box(x, walkY + 9.65, -4.8, 1.3, 0.4, 0.2, masonry(1.04));
    if (i < 6 && i !== 2) {
      addDressedSlit(target, x + 4.125, walkY + 3.0, -4.9, { width: 0.2, height: 1.7, ry: 0 });
      addDressedSlit(target, x + 4.125, walkY + 11.0, -4.9, { width: 0.5, height: 1.1, ry: 0, deep: 0.08 });
    }
  }
  addDressedSlit(target, 26, walkY + 3.0, -4.9, { width: 0.2, height: 1.7, ry: 0 });
  addDressedSlit(target, 30, walkY + 3.0, -4.9, { width: 0.2, height: 1.7, ry: 0 });
  buildArchedKeepDoor(target, { shapes, color, transform });
  for (let x = -33; x <= 21.5; x += 1.25) {
    stone.box(x, walkY + 14.1, -4.64, 0.45, 0.9, 0.52, masonry(0.8));
    stone.box(x, walkY + 13.6, -4.76, 0.45, 0.5, 0.28, masonry(0.75));
  }
  addCrenelRun(target, { start: -33.5, end: 22, y: walkY + 15, offset: -4.8, axis: 0 });
  addCrenelRun(target, { start: 22, end: 33.5, y: walkY + 12, offset: -5.3, axis: 0 });
  addCrenelRun(target, { start: -30, end: -5, y: walkY + 15, offset: 21.6, axis: 1 });
  addCrenelRun(target, { start: -33.5, end: 22, y: walkY + 15, offset: -30.1, axis: 0 });
  stone.box(-2, walkY + 15, -19, 11, 16, 11, masonry(0.94));
  stone.box(-2, walkY + 30.2, -19, 12.2, 0.8, 12.2, masonry(0.86));
  addCrenelRun(target, { start: -8.1, end: 4.1, y: walkY + 31, offset: -13.3, axis: 0 });
  addCrenelRun(target, { start: -8.1, end: 4.1, y: walkY + 31, offset: -24.7, axis: 0 });
  addCrenelRun(target, { start: -24.7, end: -13.3, y: walkY + 31, offset: -7.7, axis: 1 });
  addCrenelRun(target, { start: -24.7, end: -13.3, y: walkY + 31, offset: 3.7, axis: 1 });
  for (const yy of [19, 25]) {
    addDressedSlit(target, -2, walkY + yy, -13.5, { width: 0.22, height: 1.6, ry: 0 });
    addDressedSlit(target, 3.5, walkY + yy, -19, { width: 0.22, height: 1.6, ry: Math.PI / 2 });
    addDressedSlit(target, -7.5, walkY + yy, -19, { width: 0.22, height: 1.6, ry: -Math.PI / 2 });
  }
  stone.box(-37, 57, -40, 3.2, 22, 62, masonry(0.86));
  stone.box(38, 57, -38, 3.2, 20, 60, masonry(0.86));
}

/**
 * Adds a tall flared cylindrical tower with a 28-corbel ring, crenellated parapet, multi-level arrow slits, and an
 * optional conical slate roof with iron finial and eaves windows.
 * @param {object} target - Fortress context `{ stone, iron, masonry }`.
 * @param {object} towerShapes - 28-sided unit geometries `{ cyl28, cyl28Flared, cone28 }`.
 * @param {object} spec - Tower dimensions and placement in metres.
 * @param {number} spec.x - The centre's X in metres.
 * @param {number} spec.z - The centre's Z in metres.
 * @param {number} spec.radius - Shaft top radius in metres.
 * @param {number} spec.y0 - Foundation bottom Y in metres.
 * @param {number} spec.y1 - Parapet base Y in metres.
 * @param {boolean} [spec.roof=false] - Add conical roof, finial and eaves windows.
 * @param {object} options - Unit shapes and transform helper.
 * @param {object} options.shapes - Unit shapes (`{ cyl6 }`).
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @returns {void}
 */
export function buildFlaredRoundTower(
  target,
  towerShapes,
  { x: cx, z: cz, radius, y0, y1, roof = false },
  { shapes, transform = defaultTransform },
) {
  const { stone, iron, masonry } = target;
  const { cyl28, cyl28Flared, cone28 } = towerShapes;
  stone.add(cyl28Flared, masonry(0.92), transform(cx, y0, cz, radius * 2, y1 - y0, radius * 2));
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    stone.box(cx + Math.sin(a) * (radius + 0.2), y1 - 1.5, cz + Math.cos(a) * (radius + 0.2), 0.6, 1.5, 0.75, masonry(0.8), a);
  }
  stone.add(cyl28, masonry(0.97), transform(cx, y1, cz, radius * 2 + 1.5, 1.0, radius * 2 + 1.5));
  const nm = Math.round(radius * 2.1);
  for (let i = 0; i < nm; i++) {
    const a = ((i + 0.5) / nm) * TAU;
    stone.box(cx + Math.sin(a) * (radius + 0.42), y1 + 1.0, cz + Math.cos(a) * (radius + 0.42), 1.45, 1.05, 0.6, masonry(), a);
  }
  for (let lv = 0; lv < Math.floor((y1 - 76) / 8); lv++)
    for (let i = 0; i < 5; i++) {
      const a = ((i + (lv % 2) * 0.5) / 5) * TAU + 0.4;
      const rr = radius * (1 + 0.1 * (1 - (76 + lv * 8 - y0) / (y1 - y0))) + 0.01;
      addDressedSlit(target, cx + Math.sin(a) * rr, 74 + lv * 8, cz + Math.cos(a) * rr, { width: 0.2, height: 1.7, ry: a });
    }
  if (roof) {
    stone.add(cyl28, masonry(0.9), transform(cx, y1 + 1.0, cz, radius * 2 - 1.6, 1.6, radius * 2 - 1.6));
    stone.add(cone28, [0.085, 0.095, 0.115], transform(cx, y1 + 2.6, cz, radius * 2 - 0.6, radius * 1.65, radius * 2 - 0.6));
    iron.add(shapes.cyl6, [0.03, 0.03, 0.032], transform(cx, y1 + 2.4 + radius * 1.65, cz, 0.12, 1.6, 0.12));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.2;
      stone.box(
        cx + Math.sin(a) * (radius + 0.03),
        y1 - 5.2,
        cz + Math.cos(a) * (radius + 0.03),
        0.55,
        0.85,
        0.05,
        [0.05, 0.065, 0.075],
        a,
      );
    }
  }
}

/**
 * Builds one or more flared cylindrical fortress towers from a list of tower specs using shared 28-sided unit cylinders
 * and cones.
 * @param {object} target - Fortress context `{ stone, iron, masonry }`.
 * @param {Array<{ x: number, z: number, radius: number, y0: number, y1: number, roof?: boolean }>} specs - Tower list.
 * @param {object} options - Unit shapes and transform helper.
 * @param {object} options.shapes - Unit shapes (`{ cyl6 }`).
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @returns {void}
 */
export function buildKeepTowers(target, specs, { shapes, transform = defaultTransform }) {
  const towerShapes = {
    cyl28: new THREE.CylinderGeometry(0.5, 0.5, 1, 28).translate(0, 0.5, 0),
    cyl28Flared: new THREE.CylinderGeometry(0.5, 0.55, 1, 28).translate(0, 0.5, 0),
    cone28: new THREE.ConeGeometry(0.5, 1, 28).translate(0, 0.5, 0),
  };
  for (const spec of specs) buildFlaredRoundTower(target, towerShapes, spec, { shapes, transform });
}
