/**
 * The furniture of a room, built from the real thing's proportions: tables, benches, stools and chairs, barrels, shelves, and
 * what stands on them (tankards, jugs, bottles, books, cards), and a rug. Each is placed in a room's frame (`startRoom`): (x, z)
 * its middle on the floor, yaw its turn about the vertical, y its foot where it stands on something; colours are sRGB hex. What
 * stands on the floor bars the way and blocks the room's baked light.
 * @module
 */

import * as THREE from 'three';
import { dim } from '../math/color.js';
import { createHash } from '../math/random.js';
import { C, createUnitShapes } from './primitives.js';
import { bar, barRound, occludeRoom, put, shape } from './room-frame.js';

const OAK = 0x4b3826,
  PEWTER = [0.42, 0.42, 0.4],
  BARREL_OAK = 0x6a4a2c,
  HOOPS = [0.09, 0.085, 0.08],
  JUG = 0x8a6a48,
  BOTTLE_GLASS = 0x1e3a24,
  CORK = [0.5, 0.4, 0.28],
  BINDINGS = [0x4a2a22, 0x2c3a30, 0x5a4a2a, 0x3a2e44, 0x6a3a22, 0x2a2a30], // the colours of books' bindings
  CARD_FACE = [0.72, 0.68, 0.58],
  CARD_BACK = [0.32, 0.12, 0.1],
  PLUSH = 0x5a2a24, // a stuffed chair's cloth
  STAVE_BOW = 0.1; // a barrel's staves bow out this share of its width from its heads to its middle

/**
 * A point turned by yaw about (x, z): u along the thing's width, v along its depth.
 * @returns {number[]} [x, z]
 */
export const turn = (x, z, yaw, u, v) => [x + u * Math.cos(yaw) + v * Math.sin(yaw), z - u * Math.sin(yaw) + v * Math.cos(yaw)];

/**
 * Makes a room's furniture builders.
 * @param {object} [options]
 * @param {object} [options.shapes] - The unit shapes (`createUnitShapes`).
 * @param {(i: number, j: number, salt: number) => number} [options.hash] - A hash in [0, 1), which gives each plank, book and card
 * its own tone and place.
 * @returns {object} `table(R, x, z, w, d, h, yaw, { tone, top, turned })`, `bench(R, x, z, len, yaw, { tone })`, `stool(R, x, z,
 * { tone, h, yaw })`, `chair(R, x, z, yaw, { tone, arms, plush, cloth, y })`, `barrel(R, x, y, z, { r, h, tone, lying, yaw })`,
 * `tankard(R, x, y, z, yaw)`, `jug(R, x, y, z, tone)`, `bottle(R, x, y, z, tone)`, `books(R, x, y, z, yaw, len, seed)`,
 * `shelves(R, x, z, yaw, long, deep, rows, fill)`, `cards(R, x, y, z, n, seed)`, `rug(R, x, z, w, d, field, border, yaw)` and
 * `turn`.
 */
export function createRoomFurniture({ shapes: U = createUnitShapes(), hash = createHash() } = {}) {
  // A barrel's belly as a unit lathe (1 across at its widest, 1 tall, its foot at 0). Its heads are left open: a barrel is seen
  // from its side, and the hoops and the ends of a rack hide them.
  const BARREL = new THREE.LatheGeometry(
    Array.from({ length: 9 }, (_, i) => new THREE.Vector2(0.5 * (1 - STAVE_BOW * (2 * (i / 8) - 1) ** 2), i / 8)),
    16,
  );

  // A table: a top of planks (w by d, its upper face at h) on four legs, with aprons under its edge and stretchers low between the legs.
  function table(R, x, z, w, d, h, yaw = 0, o = {}) {
    const oak = C(o.tone ?? OAK),
      planks = Math.max(2, Math.round(d / 0.22)),
      top = o.top ?? 0.05,
      seed = Math.round(x * 13 + z * 7);
    for (let i = 0; i < planks; i++) {
      const v = -d / 2 + (i + 0.5) * (d / planks),
        [px, pz] = turn(x, z, yaw, 0, v);
      put(R.B.wood, R, px, h - top, pz, w, top, d / planks - 0.006, dim(oak, 0.95 + 0.2 * hash(i, seed, 7101)), yaw);
    }
    const lx = w / 2 - 0.1,
      lz = d / 2 - 0.1;
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const [px, pz] = turn(x, z, yaw, a * lx, b * lz);
      if (o.turned) shape(R.B.wood, R, U.cyl, dim(oak, 0.9), px, 0, pz, 0.075, h - top, 0.075);
      else put(R.B.wood, R, px, 0, pz, 0.07, h - top, 0.07, dim(oak, 0.9), yaw);
    }
    for (const s of [-1, 1]) {
      const [ax, az] = turn(x, z, yaw, 0, s * lz),
        [bx, bz] = turn(x, z, yaw, s * lx, 0);
      put(R.B.wood, R, ax, h - top - 0.1, az, w - 0.2, 0.1, 0.03, dim(oak, 0.8), yaw);
      put(R.B.wood, R, bx, h - top - 0.1, bz, 0.03, 0.1, d - 0.2, dim(oak, 0.8), yaw);
      put(R.B.wood, R, bx, 0.12, bz, 0.035, 0.05, d - 0.2, dim(oak, 0.75), yaw);
    }
    put(R.B.wood, R, x, 0.12, z, w - 0.2, 0.05, 0.035, dim(oak, 0.75), yaw);
    occludeRoom(R, x, h - top - 0.06, z, w * 0.96, top + 0.06, d * 0.96, yaw);
    bar(R, x, z, w / 2, d / 2, yaw);
  }
  // A bench: a thick plank seat (len long, its top at 0.45) on two splayed trestle ends with a stretcher between.
  function bench(R, x, z, len, yaw = 0, o = {}) {
    const oak = C(o.tone ?? OAK),
      h = 0.45;
    put(R.B.wood, R, x, h - 0.05, z, len, 0.05, 0.3, dim(oak, 1.05), yaw);
    for (const s of [-1, 1]) {
      const [px, pz] = turn(x, z, yaw, s * (len / 2 - 0.18), 0);
      put(R.B.wood, R, px, 0, pz, 0.05, h - 0.05, 0.28, dim(oak, 0.85), yaw);
    }
    const [cx, cz] = turn(x, z, yaw, 0, 0);
    put(R.B.wood, R, cx, 0.16, cz, len - 0.4, 0.06, 0.04, dim(oak, 0.8), yaw);
    occludeRoom(R, x, h - 0.06, z, len * 0.96, 0.06, 0.28, yaw);
    bar(R, x, z, len / 2, 0.15, yaw);
  }
  // A stool: a round seat on three splayed legs.
  function stool(R, x, z, o = {}) {
    const oak = C(o.tone ?? OAK),
      h = o.h ?? 0.46;
    shape(R.B.wood, R, U.cyl, dim(oak, 1.1), x, h - 0.04, z, 0.34, 0.04, 0.34);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + (o.yaw ?? 0.3);
      shape(
        R.B.wood,
        R,
        U.cyl6,
        oak,
        x + Math.cos(a) * 0.12,
        0,
        z + Math.sin(a) * 0.12,
        0.035,
        h - 0.03,
        0.035,
        0,
        Math.sin(a) * 0.12,
        -Math.cos(a) * 0.12,
      );
    }
  }
  // A chair facing yaw (its sitter looks along +v): a seat on four legs and a back of slats; `arms` gives it arms, `plush` a stuffed
  // seat and back in cloth of colour `cloth`; `y` the height of the floor it stands on.
  function chair(R, x, z, yaw = 0, o = {}) {
    const lift = (gb, px, y, pz, ...rest) => put(gb, R, px, (o.y ?? 0) + y, pz, ...rest),
      oak = C(o.tone ?? OAK),
      w = o.plush ? 0.66 : 0.46,
      d = o.plush ? 0.62 : 0.44,
      h = o.plush ? 0.42 : 0.46,
      back = o.plush ? 1.05 : 0.95,
      leg = (u, v, top) => {
        const [px, pz] = turn(x, z, yaw, u, v);
        lift(R.B.wood, px, 0, pz, 0.05, top, 0.05, dim(oak, 0.85), yaw);
      };
    leg(-w / 2 + 0.04, d / 2 - 0.04, h);
    leg(w / 2 - 0.04, d / 2 - 0.04, h);
    leg(-w / 2 + 0.04, -d / 2 + 0.04, back);
    leg(w / 2 - 0.04, -d / 2 + 0.04, back);
    const [sx, sz] = turn(x, z, yaw, 0, 0);
    lift(R.B.wood, sx, h - 0.04, sz, w, 0.05, d, dim(oak, 1.05), yaw);
    const [bx, bz] = turn(x, z, yaw, 0, -d / 2 + 0.04);
    if (o.plush) {
      const cloth = C(o.cloth ?? PLUSH),
        [cx, cz] = turn(x, z, yaw, 0, 0.03),
        [kx, kz] = turn(x, z, yaw, 0, -d / 2 + 0.11);
      lift(R.B.cloth, cx, h + 0.01, cz, w - 0.08, 0.12, d - 0.12, cloth, yaw);
      lift(R.B.cloth, kx, h + 0.1, kz, w - 0.1, back - h - 0.12, 0.12, dim(cloth, 0.92), yaw, -0.1);
      lift(R.B.wood, bx, back - 0.06, bz, w, 0.07, 0.07, dim(oak, 1.1), yaw);
    } else {
      lift(R.B.wood, bx, back - 0.1, bz, w - 0.06, 0.08, 0.03, dim(oak, 1.05), yaw);
      for (const u of [-0.12, 0, 0.12]) {
        const [px, pz] = turn(x, z, yaw, u, -d / 2 + 0.04);
        lift(R.B.wood, px, h + 0.04, pz, 0.04, back - h - 0.16, 0.02, dim(oak, 0.95), yaw);
      }
    }
    if (o.arms)
      for (const s of [-1, 1]) {
        const [ax, az] = turn(x, z, yaw, s * (w / 2 - 0.03), 0),
          [fx, fz] = turn(x, z, yaw, s * (w / 2 - 0.03), d / 2 - 0.05);
        lift(R.B.wood, ax, h + 0.22, az, 0.07, 0.05, d, dim(oak, 1.1), yaw);
        lift(R.B.wood, fx, h, fz, 0.05, 0.22, 0.05, dim(oak, 0.9), yaw);
      }
    occludeRoom(R, x, (o.y ?? 0) + h - 0.05, z, w * 0.92, 0.08, d * 0.92, yaw);
    barRound(R, x, z, w * 0.45);
  }

  // A barrel of oak staves bound with iron hoops: standing, or lying on its side along yaw (`lying`, its axis at height y + r).
  function barrel(R, x, y, z, o = {}) {
    const r = o.r ?? 0.3,
      h = o.h ?? 0.82,
      oak = C(o.tone ?? BARREL_OAK),
      lying = !!o.lying,
      yaw = o.yaw ?? 0,
      dx = Math.sin(yaw),
      dz = Math.cos(yaw),
      // a length of the barrel from s0 to s1 metres along its axis (from its middle), `wide` times its belly's width
      length = (gb, geo, s0, s1, wide, col) =>
        lying
          ? shape(gb, R, geo, col, x + dx * s0, y + r, z + dz * s0, 2 * r * wide, s1 - s0, 2 * r * wide, yaw, Math.PI / 2)
          : shape(gb, R, geo, col, x, y + h / 2 + s0, z, 2 * r * wide, s1 - s0, 2 * r * wide);
    length(R.B.wood, BARREL, -h / 2, h / 2, 1, oak);
    for (const s of [-1, 1]) length(R.B.wood, U.cyl16, s * (h / 2 - 0.03) - 0.01, s * (h / 2 - 0.03) + 0.01, 0.88, dim(oak, 0.78)); // the heads, set in the chime
    for (const s of [-0.43, -0.3, 0.3, 0.43]) {
      const bulge = 1 - STAVE_BOW * (2 * s) ** 2; // the belly's width where the hoop sits
      length(R.B.metal, U.cyl16, s * h - 0.018, s * h + 0.018, bulge + 0.02, HOOPS);
    }
    if (!lying) {
      occludeRoom(R, x, y, z, r * 1.85, h * 0.96, r * 1.85);
      bar(R, x, z, r, r);
    }
  }
  // A pewter tankard with its handle, y its foot.
  function tankard(R, x, y, z, yaw = 0) {
    shape(R.B.metal, R, U.cyl, PEWTER, x, y, z, 0.085, 0.13, 0.085);
    shape(R.B.metal, R, U.cyl, dim(PEWTER, 0.85), x, y + 0.13, z, 0.09, 0.012, 0.09);
    const [hx, hz] = turn(x, z, yaw, 0.06, 0);
    put(R.B.metal, R, hx, y + 0.03, hz, 0.02, 0.08, 0.012, dim(PEWTER, 0.8), yaw);
  }
  // A glazed jug or pitcher, y its foot.
  function jug(R, x, y, z, col = JUG) {
    shape(R.B.cloth, R, U.sph, C(col), x, y + 0.09, z, 0.16, 0.2, 0.16);
    shape(R.B.cloth, R, U.cyl, dim(C(col), 0.9), x, y + 0.16, z, 0.08, 0.08, 0.08);
    shape(R.B.cloth, R, U.cyl, dim(C(col), 0.85), x, y, z, 0.1, 0.03, 0.1);
  }
  // A bottle of dark green glass, y its foot.
  function bottle(R, x, y, z, col = BOTTLE_GLASS) {
    shape(R.B.cloth, R, U.cyl, C(col), x, y, z, 0.075, 0.2, 0.075);
    shape(R.B.cloth, R, U.cone, C(col), x, y + 0.2, z, 0.075, 0.06, 0.075);
    shape(R.B.cloth, R, U.cyl, C(col), x, y + 0.24, z, 0.026, 0.07, 0.026);
    shape(R.B.cloth, R, U.cyl, CORK, x, y + 0.305, z, 0.022, 0.02, 0.022);
  }
  // A row of books on a shelf from x0 to x1 along it (u along yaw), y the shelf's top, leaning a little where the row ends short.
  function books(R, x, y, z, yaw, len, seed) {
    let u = -len / 2;
    for (let i = 0; u < len / 2 - 0.05; i++) {
      const k = hash(i, seed, 7201),
        w = 0.03 + 0.03 * k,
        h = 0.2 + 0.1 * hash(seed, i, 7202),
        [px, pz] = turn(x, z, yaw, u + w / 2, 0);
      put(R.B.cloth, R, px, y, pz, w, h, 0.17 + 0.05 * k, dim(C(BINDINGS[(i + seed) % BINDINGS.length]), 0.75 + 0.3 * k), yaw);
      u += w + 0.003;
    }
  }
  // Shelves against a wall: uprights and boards (`rows` heights), long along yaw, deep out from the wall; `fill(row, x, y, z)` stocks each board.
  function shelves(R, x, z, yaw, long, deep, rows, fill) {
    const oak = C(OAK);
    for (const s of [-1, 1]) {
      const [px, pz] = turn(x, z, yaw, s * (long / 2 - 0.02), 0);
      put(R.B.wood, R, px, 0, pz, 0.04, rows[rows.length - 1] + 0.1, deep, dim(oak, 0.85), yaw);
    }
    rows.forEach((y, i) => {
      put(R.B.wood, R, x, y - 0.03, z, long, 0.03, deep, dim(oak, 1.05), yaw);
      fill?.(i, x, y, z);
    });
    occludeRoom(R, x, 0, z, long * 0.96, rows[rows.length - 1] + 0.08, deep * 0.9, yaw);
    bar(R, x, z, long / 2, deep / 2, yaw);
  }
  // A candle-lit board game of cards: a scatter of cards on a table top at y round (x, z), some face up.
  function cards(R, x, y, z, n, seed) {
    for (let i = 0; i < n; i++) {
      const a = hash(i, seed, 7301) * Math.PI * 2,
        r = 0.08 + 0.22 * hash(seed, i, 7302),
        up = hash(i, i, 7303) > 0.5;
      put(R.B.cloth, R, x + Math.cos(a) * r, y + 0.001 + i * 0.0015, z + Math.sin(a) * r, 0.06, 0.003, 0.09, up ? CARD_FACE : CARD_BACK, a);
    }
  }
  // A rug over the floor, a field of one colour inside a border of another.
  function rug(R, x, z, w, d, field, border, yaw = 0) {
    put(R.B.cloth, R, x, -0.002, z, w, 0.012, d, C(border), yaw);
    put(R.B.cloth, R, x, -0.001, z, w - 0.22, 0.012, d - 0.22, C(field), yaw);
    put(R.B.cloth, R, x, 0, z, w - 0.5, 0.012, d - 0.5, dim(C(border), 0.85), yaw);
    put(R.B.cloth, R, x, 0.001, z, w - 0.62, 0.012, d - 0.62, dim(C(field), 1.06), yaw);
  }

  return { table, bench, stool, chair, barrel, tankard, jug, bottle, books, shelves, cards, rug, turn };
}
