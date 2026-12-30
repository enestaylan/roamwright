/**
 * A great domed hall for a town of today: a square of tall windows, half domes leaning on it from four sides, a ring of small windows
 * under the great dome, and four slender towers with galleries. A maker for `planQuarter({ landmarks })`. Worker-safe.
 *
 * ```js
 * const { walls, glass } = buildDomedHall({ x: 0, z: 0, size: [60, 50], height: 42 }); // or a maker for `planQuarter({ landmarks })`
 * ```
 *
 * @level whole
 * @need a great domed hall in a town of today
 * @module
 */

import { CityFaces, ROOM, SIDE, SURFACE } from '../builder/city-surface.js';
import { LEVEL, addPane } from './city-window.js';
import { pierceWall } from './city-walling.js';
import { C } from '../builder/primitives.js';

const STONE = C(0xb9ae98),
  TRIM = C(0xcfc6b2),
  LEAD = C(0x75808a),
  GILT = [0.62, 0.43, 0.14],
  DARK = [0.05, 0.05, 0.055],
  GLOW = [1, 0.76, 0.46];
const WINDOW = Object.freeze({ wide: 1.5, bay: 3.9 }); // metres
const ROUND = 36; // faces round a dome
const WEDGES = 12; // stones in the round head of a window
const ON_WALL = 0.03; // metres a pane lies off a wall that has no hole for it
const RISE = 0.86; // how high a dome stands for its breadth: a little less than half a ball

// The profile of a dome, from its rim to its crown.
const domeOf = (radius, pieces) =>
  Array.from({ length: pieces + 1 }, (_, i) => {
    const angle = (i / pieces) * (Math.PI / 2);
    return [Math.cos(angle) * radius, Math.sin(angle) * radius * RISE];
  });

// The spike on a dome's crown: balls on a rod.
function layFinial(faces, foot, high) {
  faces.use(SURFACE.metal, GILT, 0.05);
  const ball = (at, radius) => [
    [radius * 0.3, at - radius],
    [radius, at],
    [radius * 0.3, at + radius],
  ];
  faces.turned(foot, [[high * 0.05, 0], ...ball(high * 0.22, high * 0.11), ...ball(high * 0.5, high * 0.075), [0.001, high]], { sides: 8 });
}

// A line of lamps round a gallery or a dome's foot, alight by night.
function layLampRing(faces, foot, radius, sides) {
  faces.use(SURFACE.lamp, GLOW, 0.3);
  faces.drum(foot, 0.09, [radius, radius], { sides, capped: false });
}

// Every level has the same domes: where one form passes into the next, two that differ would shade one another.
function layDome(faces, foot, radius, { arc, finial = 0 } = {}) {
  const sides = ROUND;
  faces.use(SURFACE.metal, LEAD, 0.25);
  faces.turned(foot, domeOf(radius, 8), { sides, arc });
  faces.use(SURFACE.stone, TRIM, 0.3);
  faces.turned(
    [foot[0], foot[1] - 0.45, foot[2]],
    [
      [radius, 0],
      [radius + 0.35, 0.12],
      [radius + 0.35, 0.4],
      [radius, 0.46],
    ],
    { sides, arc },
  );
  if (finial) layFinial(faces, [foot[0], foot[1] + radius * RISE - 0.05, foot[2]], finial);
}

// The round head of an opening: the wall drawn in to its half circle, `out` metres before it, and a ring of wedges on it.
function layRoundHead(walls, { u0, u1, v1 }, out = 0) {
  const reach = (u1 - u0) / 2,
    at = (k, radius) => {
      const angle = (k / WEDGES) * Math.PI;
      return [(u0 + u1) / 2 - Math.cos(angle) * radius, v1 - reach + Math.sin(angle) * radius];
    },
    along = Array.from({ length: WEDGES }, (_, k) => k);
  walls.use(SURFACE.stone, STONE, 0.4);
  for (const k of along) {
    const [left, right] = [at(k, reach), at(k + 1, reach)];
    walls.face([
      [...left, out],
      [...right, out],
      [left[0], v1, out],
      [right[0], v1, out],
    ]);
  }
  walls.use(SURFACE.stone, TRIM, 0.3);
  for (const k of along)
    walls.face([at(k, reach), at(k + 1, reach), at(k, reach + 0.32), at(k + 1, reach + 0.32)].map(corner => [...corner, 0.08]));
}

// A wall of the square: two rows of tall windows with round heads between flat piers, a cornice over them. Piers and heads give the wall its
// look from any distance, so every level has them; afar the panes lie on the wall and not in it, and only near by have they bars.
function buildSide(walls, glass, half, high, level) {
  const cut = level !== LEVEL.far,
    bays = Math.max(1, Math.floor((half * 2 - 3) / WINDOW.bay)),
    from = half - (bays * WINDOW.bay) / 2,
    rows = [
      [1.2, high * 0.46],
      [high * 0.56, high - 1.6],
    ];
  rows.forEach(([v0, v1], row) => {
    const [foot, top] = row ? [high * 0.5, high] : [0, high * 0.5],
      holes = Array.from({ length: bays }, (_, i) => {
        const middle = from + (i + 0.5) * WINDOW.bay;
        return { u0: middle - WINDOW.wide / 2, u1: middle + WINDOW.wide / 2, v0, v1 };
      });
    walls.use(SURFACE.stone, STONE, 0.4);
    if (cut) pierceWall(walls, [0, half * 2], [foot, top], holes, 0.4);
    else walls.panel(0, foot, half * 2, top);
    for (const hole of holes) {
      const { u0, u1 } = hole,
        room = { kind: ROOM.lobby, u: u0 - 1.2, v: v0, width: WINDOW.bay, height: v1 - v0, seed: 40 + row, colour: STONE };
      walls.use(SURFACE.stone, STONE, 0.4);
      if (cut) walls.recess([u0, u1], [v0, v1], [-0.5, 0]);
      addPane(glass, [u0, u1], [v0, v1], cut ? -0.4 : ON_WALL, room);
      layRoundHead(walls, hole, cut ? 0 : ON_WALL + 0.02);
      if (level !== LEVEL.near) continue;
      walls.use(SURFACE.metal, DARK, 0.2);
      for (const share of [0.33, 0.67]) {
        const v = v0 + (v1 - v0) * share;
        walls.slab([u0, u1], [v - 0.03, v + 0.03], [-0.4, -0.32], SIDE.front + SIDE.top);
      }
      walls.slab([(u0 + u1) / 2 - 0.03, (u0 + u1) / 2 + 0.03], [v0, v1], [-0.4, -0.31], SIDE.front + SIDE.left + SIDE.right);
    }
  });
  walls.use(SURFACE.stone, TRIM, 0.35);
  for (let i = 0; i <= bays; i++) {
    const u = from + i * WINDOW.bay;
    walls.slab([u - 0.35, u + 0.35], [0, high - 0.9], [0, 0.22], SIDE.front + SIDE.left + SIDE.right);
  }
  walls.slab([-0.5, half * 2 + 0.5], [high - 0.9, high - 0.35], [-0.3, 0.5]);
  walls.slab([-0.75, half * 2 + 0.75], [high - 0.35, high], [-0.3, 0.75]);
}

// A slender tower: a square foot, a round shaft in two lengths with a gallery between, a pointed cap.
function buildSpire(walls, [u, out], high) {
  const sides = 14,
    [foot, gallery, cap] = [high * 0.2, high * 0.64, high * 0.84];
  walls.use(SURFACE.stone, STONE, 0.4);
  walls.slab([u - 1.8, u + 1.8], [0, foot], [out - 1.8, out + 1.8], SIDE.all - SIDE.bottom);
  walls.turned(
    [u, 0, out],
    [
      [1.75, foot],
      [1.3, foot + 1.6],
      [1.22, gallery - 1.6],
      [2.05, gallery],
      [2.05, gallery + 0.2],
    ],
    { sides },
  );
  walls.drum([u, gallery + 0.2, out], 0.01, [2.05, 2.05], { sides });
  layLampRing(walls, [u, gallery + 0.05, out], 2.08, sides);
  walls.use(SURFACE.stone, TRIM, 0.3);
  walls.drum([u, gallery + 0.2, out], 1, [2, 2], { sides, capped: false });
  walls.turned(
    [u, 0, out],
    [
      [1.05, gallery + 0.2],
      [1, cap],
      [1.35, cap + 0.35],
    ],
    { sides },
  );
  walls.use(SURFACE.metal, LEAD, 0.2);
  walls.turned(
    [u, cap + 0.35, out],
    [
      [1.4, 0],
      [0.62, (high - cap) * 0.6],
      [0.06, high - cap],
    ],
    { sides },
  );
  layFinial(walls, [u, high + 0.3, out], 1.9);
}

/**
 * Builds a domed hall.
 *
 * @param {import('./city-quarter.js').Landmark} spec Where it stands: `x`, `y` and `z` of its middle, `yaw`, its `size` (the shorter side is
 *   its breadth, towers and all) and its `height` to the dome's crown, metres.
 * @param {object} [options]
 * @param {number} [options.level=0] How finely, a number of `LEVEL` (city-window.js).
 * @param {boolean} [options.spires=true] Whether four slender towers stand at its corners.
 * @returns {{ walls: ReturnType<CityFaces['parts']>, glass: ReturnType<CityFaces['parts']> }} Its faces, the panes apart, as `buildHouse`
 *   gives a house's.
 */
export function buildDomedHall({ x, y = 0, z, yaw = 0, size, height }, { level = LEVEL.near, spires = true } = {}) {
  const walls = new CityFaces(),
    glass = new CityFaces({ panes: true }),
    breadth = Math.min(...size),
    half = breadth * (spires ? 0.37 : 0.48),
    // the crown is the drum and the dome over the roofs of the half domes
    great = half * 0.62,
    side = great * 0.8,
    ring = height * 0.09,
    high = height - great * RISE - ring - side * RISE * 0.55,
    [ax, az] = [Math.cos(yaw), Math.sin(yaw)],
    middle = { x, y, z, ax, az, nx: -az, nz: ax };
  walls.seed = glass.seed = 61;
  for (let i = 0; i < 4; i++) {
    const angle = yaw + (i * Math.PI) / 2,
      [ux, uz] = [Math.cos(angle), Math.sin(angle)],
      frame = { x: x - ux * half - uz * half, y, z: z - uz * half + ux * half, ax: ux, az: uz, nx: -uz, nz: ux };
    walls.place(frame);
    glass.place(frame);
    buildSide(walls, glass, half, high, level);
    // a half dome looks out over this side, on a low half ring of its own
    walls.use(SURFACE.stone, STONE, 0.35);
    const lean = [half, high, great * 0.72 - half];
    walls.turned(
      lean,
      [
        [side, 0],
        [side, side * 0.2],
      ],
      { sides: ROUND, arc: [-0.25, 0.25] },
    );
    layDome(walls, [lean[0], high + side * 0.2, lean[2]], side, { arc: [-0.25, 0.25] });
    // a door as high as two men and a half, with steps before it
    if (i) continue;
    walls.use(SURFACE.stone, TRIM, 0.3);
    walls.slab([half - 3.4, half + 3.4], [0, 7.4], [0, 1.1]);
    walls.use(SURFACE.wood, [0.1, 0.055, 0.03], 0.3);
    walls.panel(half - 1.7, 0.4, half + 1.7, 5.6, 1.13);
    walls.use(SURFACE.granite, C(0xa49f94), 0.3);
    for (let step = 0; step < 3; step++)
      walls.slab([half - 4.4 + step * 0.3, half + 4.4 - step * 0.3], [step * 0.14, step * 0.14 + 0.14], [0, 2.6 - step * 0.4]);
  }
  walls.place(middle);
  glass.place(middle);
  walls.use(SURFACE.felt, C(0x8d8778), 0.3);
  walls.slab([-half, half], [high - 0.1, high], [-half, half], SIDE.top);
  const base = high + side * RISE * 0.55;
  walls.use(SURFACE.stone, STONE, 0.35);
  walls.slab([-great * 0.98, great * 0.98], [high, base], [-great * 0.98, great * 0.98], SIDE.all - SIDE.bottom);
  for (const [u, out] of [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].map(corner => corner.map(sign => sign * great * 1.12))) {
    walls.use(SURFACE.stone, STONE, 0.35);
    walls.drum([u, high, out], base - high + 0.4, [great * 0.2, great * 0.2], { sides: 12, capped: false });
    layDome(walls, [u, base + 0.4, out], great * 0.21, { finial: great * 0.14 });
  }
  walls.use(SURFACE.stone, STONE, 0.35);
  const panes = 20;
  walls.drum([0, base, 0], ring, [great, great], { sides: panes, capped: false });
  for (let i = 0; i < panes; i++) {
    const angle = yaw - ((i + 0.5) / panes) * Math.PI * 2,
      [nx, nz] = [Math.cos(angle), Math.sin(angle)],
      out = great * Math.cos(Math.PI / panes),
      frame = { x: x + nx * out, y, z: z + nz * out, ax: nz, az: -nx, nx, nz },
      room = { kind: ROOM.lobby, u: -1, v: base, width: 2, height: ring, seed: 44, colour: STONE };
    glass.place(frame);
    addPane(glass, [-great * 0.075, great * 0.075], [base + ring * 0.18, base + ring * 0.84], 0.03, room);
  }
  layDome(walls, [0, base + ring, 0], great, { finial: great * 0.34 });
  layLampRing(walls, [0, base + ring - 0.52, 0], great + 0.06, ROUND);
  if (spires) {
    const reach = breadth / 2 - 1.9;
    for (const [u, out] of [
      [-reach, reach],
      [reach, reach],
      [reach, -reach],
      [-reach, -reach],
    ])
      buildSpire(walls, [u, out], height * 1.35);
  }
  return { walls: walls.parts(), glass: glass.parts() };
}
