/**
 * The small houses on the flat roofs of a town of today: the head of the stairs, by whose door one steps out, and the house of the
 * lift's engine with its louvres, ladder and railing. Each is built round the origin of a frame on the roof. Worker-safe.
 *
 * @level part
 * @module
 */

import { SIDE, SURFACE } from '../builder/city-surface.js';
import { LEVEL } from './city-window.js';
import { C } from '../builder/primitives.js';

const STEEL = C(0x8f9494),
  DARK = [0.02, 0.021, 0.022],
  RAILS = C(0x9ba0a0);
// What they are built of: whoever put them up spent nothing on them.
const BODIES = [
  [SURFACE.render, C(0xc9c2b2)],
  [SURFACE.brick, C(0x9a7462)],
  [SURFACE.concrete, C(0xb3aea2)],
  [SURFACE.panel, C(0xaab0b0)],
  [SURFACE.render, C(0xa9a79f)],
];
const DOORS = [C(0x5f7a78), C(0x7c8488), C(0x8a4a38), C(0x4d6174)];

// The house's own wall where it is pale enough to be seen against its roof, else one of the plain ones.
function bodyOf({ dress }, pick) {
  const [red, green, blue] = dress.wall.colour,
    pale = red * 0.3 + green * 0.59 + blue * 0.11 > 0.13;
  if (pale && pick < 0.45) return [dress.wall.surface, dress.wall.colour];
  return BODIES[(dress.seed + Math.floor(pick * 5)) % BODIES.length];
}

// Slats in a frame over the dark, on the front of the frame at `out`.
function louvres(walls, [u0, u1], [v0, v1], out, near) {
  walls.use(SURFACE.paint, DARK, 0);
  walls.panel(u0, v0, u1, v1, out + 0.012);
  walls.use(SURFACE.metal, STEEL, 0.55);
  for (const [a, b, c, d] of [
    [u0 - 0.05, u1 + 0.05, v0 - 0.05, v0],
    [u0 - 0.05, u1 + 0.05, v1, v1 + 0.05],
    [u0 - 0.05, u0, v0, v1],
    [u1, u1 + 0.05, v0, v1],
  ])
    walls.slab([a, b], [c, d], [out, out + 0.07], near ? SIDE.noBack : SIDE.front);
  const count = Math.round((v1 - v0) / (near ? 0.11 : 0.3)),
    step = (v1 - v0) / count;
  for (let i = 0; i < count; i++) {
    const v = v0 + step * i;
    walls.face([
      [u0, v, out + 0.065],
      [u1, v, out + 0.065],
      [u0, v + step * 0.72, out + 0.02],
      [u1, v + step * 0.72, out + 0.02],
    ]);
  }
}

// A steel door in its frame, with a step before it, a handle and a lamp over it.
function steelDoor({ walls, dress, level }, u, out) {
  const [u0, u1, v0, v1] = [u - 0.46, u + 0.46, 0.18, 2.2],
    near = level === LEVEL.near;
  walls.use(SURFACE.granite, C(0x9a968c), 0.7);
  walls.slab([u0 - 0.2, u1 + 0.2], [0, 0.16], [out, out + 0.55], SIDE.noBack);
  walls.use(SURFACE.metal, STEEL, 0.4);
  walls.slab([u0 - 0.07, u0], [v0 - 0.03, v1 + 0.07], [out, out + 0.05], SIDE.noBack);
  walls.slab([u1, u1 + 0.07], [v0 - 0.03, v1 + 0.07], [out, out + 0.05], SIDE.noBack);
  walls.slab([u0, u1], [v1, v1 + 0.07], [out, out + 0.05], SIDE.noBack);
  walls.use(SURFACE.metal, DOORS[dress.seed % DOORS.length], 0.6);
  walls.panel(u0, v0, u1, v1, out + 0.02);
  if (!near) return;
  walls.use(SURFACE.metal, STEEL, 0.2);
  walls.slab([u1 - 0.14, u1 - 0.1], [1.05, 1.3], [out + 0.02, out + 0.034]);
  walls.slab([u1 - 0.24, u1 - 0.1], [1.2, 1.225], [out + 0.06, out + 0.08], SIDE.all);
  walls.slab([u0 + 0.06, u1 - 0.06], [v0 + 0.04, v0 + 0.28], [out + 0.02, out + 0.032]);
  for (const v of [0.5, 1.9]) walls.slab([u0 - 0.02, u0 + 0.03], [v, v + 0.12], [out + 0.02, out + 0.05]);
  walls.use(SURFACE.lamp, [0.95, 0.8, 0.55], 0.3);
  walls.slab([u - 0.12, u + 0.12], [v1 + 0.2, v1 + 0.34], [out, out + 0.1]);
}

// Iron rungs up a wall and over its edge.
function ladder(walls, u, high, out) {
  walls.use(SURFACE.metal, RAILS, 0.7);
  for (const at of [u - 0.21, u + 0.21]) walls.bar([at, 0.3, out + 0.16], [at, high + 0.95, out + 0.16], 0.02);
  for (let v = 0.45; v < high + 0.1; v += 0.3) walls.bar([u - 0.21, v, out + 0.16], [u + 0.21, v, out + 0.16], 0.012);
  for (const v of [0.7, high - 0.4]) for (const at of [u - 0.21, u + 0.21]) walls.bar([at, v, out], [at, v, out + 0.16], 0.014);
}

function edgeRail(walls, half, deep, high) {
  walls.use(SURFACE.metal, RAILS, 0.6);
  const corners = [
    [-half, deep],
    [half, deep],
    [half, -deep],
    [-half, -deep],
  ];
  corners.forEach(([u, out], i) => {
    const [nu, nout] = corners[(i + 1) % 4],
      posts = Math.max(1, Math.round(Math.hypot(nu - u, nout - out) / 1.5));
    for (const v of [0.5, 1]) walls.bar([u, high + v, out], [nu, high + v, nout], 0.018);
    for (let k = 0; k < posts; k++) {
      const [x, y] = [u + ((nu - u) * k) / posts, out + ((nout - out) * k) / posts];
      walls.bar([x, high, y], [x, high + 1, y], 0.018);
    }
  });
}

// Four walls, the sheet that seals their foot, a felted top inside a metal edge.
function shell(work, [surface, colour], [half, deep, high]) {
  const { walls, dress, level } = work;
  walls.use(surface, colour, Math.max(0.35, dress.wear), dress.seed + 31);
  walls.drip = 0.55;
  walls.slab([-half, half], [0, high], [-deep, deep], SIDE.front);
  walls.drip = 0;
  walls.slab([-half, half], [0, high], [-deep, deep], SIDE.left + SIDE.right + SIDE.back);
  walls.use(SURFACE.felt, C(0x7f7b74), 0.6);
  walls.slab([-half, half], [high - 0.02, high + 0.04], [-deep, deep], SIDE.top);
  if (level === LEVEL.far) return;
  walls.slab([-half - 0.035, half + 0.035], [0, 0.22], [-deep - 0.035, deep + 0.035], SIDE.all - SIDE.bottom);
  walls.use(SURFACE.metal, STEEL, 0.45);
  const edge = 0.09;
  walls.slab([-half - edge, half + edge], [high - 0.1, high + 0.1], [deep, deep + edge], SIDE.all);
  walls.slab([-half - edge, half + edge], [high - 0.1, high + 0.1], [-deep - edge, -deep], SIDE.all);
  walls.slab([-half - edge, -half], [high - 0.1, high + 0.1], [-deep, deep], SIDE.all);
  walls.slab([half, half + edge], [high - 0.1, high + 0.1], [-deep, deep], SIDE.all);
}

/**
 * Builds the head of the stairs.
 *
 * @param {import('./city-window.js').HouseWork} work The house, the frame of its walls where the head is to stand.
 * @param {number} pick 0 to 1: how large it is and what it is built of.
 */
export function buildStairHead(work, pick) {
  const { walls, level } = work,
    [half, deep, high] = [1.3 + pick * 0.45, 1.75, 2.65];
  shell(work, bodyOf(work, pick), [half, deep, high]);
  if (level === LEVEL.far) return;
  const near = level === LEVEL.near,
    side = pick < 0.5 ? -0.35 : 0.35;
  steelDoor(work, side, deep);
  walls.use(SURFACE.metal, STEEL, 0.5);
  walls.slab([side - 0.7, side + 0.7], [2.42, 2.46], [deep, deep + 0.6], SIDE.all);
  if (!near) return;
  // the rain off its top, and the cable that feeds its lamp
  walls.bar([-half + 0.12, 0.25, deep + 0.05], [-half + 0.12, high - 0.1, deep + 0.05], 0.035);
  walls.use(SURFACE.paint, DARK, 0.2);
  const cable = high - 0.14; // enters the lamp below the metal lip of the roof
  walls.bar([side, cable, deep + 0.012], [half - 0.1, cable, deep + 0.012], 0.01);
  walls.bar([half - 0.1, 0, deep + 0.012], [half - 0.1, cable, deep + 0.012], 0.01);
  walls.use(SURFACE.metal, STEEL, 0.6);
  walls.drum([half * 0.4, high, -deep * 0.4], 0.45, [0.11, 0.11], { sides: 8, capped: false });
  walls.drum([half * 0.4, high + 0.45, -deep * 0.4], 0.14, [0.2, 0.05], { sides: 8 });
}

/**
 * Builds the house of the lift's engine.
 *
 * @param {import('./city-window.js').HouseWork} work The house, the frame of its walls where it is to stand.
 * @param {number} pick 0 to 1: how large it is and what it is built of.
 */
export function buildLiftHouse(work, pick) {
  const { walls, level } = work,
    [half, deep, high] = [2.2 + pick, 1.9 + pick * 0.6, 3.4 + pick];
  shell(work, bodyOf(work, 1 - pick), [half, deep, high]);
  if (level === LEVEL.far) return;
  const near = level === LEVEL.near,
    { frame, view } = walls;
  steelDoor(work, -half + 0.95, deep);
  louvres(walls, [-half + 1.9, half - 0.35], [1.5, high - 0.6], deep, near);
  // the same on the side, in the side's own frame
  const at = { x: frame.x + frame.ax * half, z: frame.z + frame.az * half };
  walls.place({ ...frame, ...at, ax: -frame.nx, az: -frame.nz, nx: frame.ax, nz: frame.az }, view);
  louvres(walls, [-deep + 0.4, -deep + 0.4 + deep * 0.7], [high - 1.5, high - 0.6], 0, near);
  if (near) ladder(walls, deep * 0.55, high, 0);
  walls.place(frame, view);
  if (!near) return;
  edgeRail(walls, half - 0.15, deep - 0.15, high);
  walls.use(SURFACE.metal, STEEL, 0.6);
  for (const u of [-half * 0.5, half * 0.35]) {
    walls.drum([u, high, 0], 0.5, [0.2, 0.2], { sides: 10, capped: false });
    walls.drum([u, high + 0.5, 0], 0.2, [0.34, 0.08], { sides: 10 });
  }
  walls.use(SURFACE.metal, STEEL, 0.4);
  walls.slab([-half + 1.62, -half + 1.8], [1.1, 1.5], [deep, deep + 0.12]);
  walls.bar([-half + 1.71, 0, deep + 0.03], [-half + 1.71, 1.1, deep + 0.03], 0.02);
}
