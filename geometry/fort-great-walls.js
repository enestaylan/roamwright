/**
 * Walkable monumental city walls: high thick stone curtains with battlements and buttresses, square towers with corbelled
 * heads reached by flights of steps from the walk, interior stairs up from the ground, and vaulted gatehouses with
 * lintels, soffit ribs, murder holes, raised portcullises, and iron-bound timber doors. Every walk, tower head and
 * stair flight registers a walkable deck so visitors can walk the whole rampart circuit. Worker-safe.
 * @module
 */

import { dim } from '../math/color.js';
import { C as defaultColor } from './primitives.js';
import { addBattlement, addPortcullis, addRampDeck } from './fort-parts.js';

const WALL_H = 11.5; // curtain height from ground to wall-walk, in metres
const WALL_T = 4.6;
const PITCH = 0.6; // stair rise per metre of run
const STEP = 0.22;
const FLIGHT_W = 2.6; // ground stair width in metres
const WALK_FLIGHT = WALL_T - 1.6; // walk-to-tower stair width in metres
const WALK_FLIGHT_OFF = -0.5;
const TOWER_GAP = 72; // target spacing between curtain towers in metres
const IRON = [0.05, 0.048, 0.045];
const DARK = [0.03, 0.028, 0.025];

const LESSER = { tower: 10.5, rise: 2.6, width: 6, height: 5, grille: 3.9 };
const GREAT = { tower: 14, rise: 5.5, width: 7.5, height: 6.1, grille: 4.6 };

/**
 * Returns the opening dimensions of a great-wall gate for exterior lighting placement.
 * @param {{ great?: boolean }} gate - Gate descriptor (`great: true` for a monumental main gate).
 * @returns {{ open: number, front: number, head: number }} Half passage width, tower projection, and passage ceiling height in metres.
 */
export function greatGateMouth(gate) {
  const spec = gate.great ? GREAT : LESSER;
  return { open: spec.width / 2, front: spec.tower / 2 + 0.35, head: spec.height };
}

/**
 * Creates a walkable monumental city-wall fortification builder bound to world hooks.
 * @param {object} [options] - World hooks and helpers.
 * @param {(space: object, x: number, z: number, hx: number, hz: number, rot: number) => void} [options.markWall] - Registers wall footprints for maps.
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {(kit: object, x: number, y: number, z: number, yaw: number, rng: () => number) => void} [options.placeStandard] - Places a banner/standard atop each great gate tower.
 * @param {(K: object, u0: number, v0: number, u1: number, v1: number, y0: number, y1: number, width: number) => void} [options.addRamp] - Registers a sloped deck for a flight of steps.
 * @returns {{
 *   battlement: (K: object, u0: number, v0: number, u1: number, v1: number, y: number, col: number[]) => void,
 *   flight: (K: object, u0: number, v0: number, u1: number, v1: number, y0: number, y1: number, width: number, base: number, col: number[]) => void,
 *   floor: (K: object, u: number, v: number, hx: number, hz: number, rot: number, y: number) => void,
 *   greatGateMouth: typeof greatGateMouth,
 *   greatWalls: (K: object, rng: () => number, col: number[]) => void,
 * }}
 */
export function createGreatWalls({
  markWall = () => {},
  color = defaultColor,
  placeStandard = () => {},
  addRamp = (K, u0, v0, u1, v1, y0, y1, width) => addRampDeck(K.sp.decks, K.f.world, u0, v0, u1, v1, y0, y1, width),
} = {}) {
  const footing = (col, k) => dim([col[0], col[1] * 0.93, col[2] * 0.84], k);

  function floor(K, u, v, hx, hz, rot, y) {
    const [x, z] = K.f.world(u, v);
    const a = K.f.yaw + rot;
    K.sp.decks.push({ x, z, hx, hz, c: Math.cos(a), s: Math.sin(a), y });
    markWall(K.sp, x, z, hx, hz, a);
  }

  function flight(K, u0, v0, u1, v1, y0, y1, width, base, col) {
    const len = Math.hypot(u1 - u0, v1 - v0);
    const ang = Math.atan2(v1 - v0, u1 - u0);
    const n = Math.max(1, Math.round((y1 - y0) / STEP));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const top = y0 + ((i + 1) / n) * (y1 - y0);
      K.stone.box(
        u0 + (u1 - u0) * t,
        base,
        -(v0 + (v1 - v0) * t),
        len / n + 0.02,
        top - base,
        width,
        dim(col, 0.9 + 0.05 * ((i * 5) % 3)),
        ang,
      );
    }
    addRamp(K, u0, v0, u1, v1, y0, y1, width);
  }

  function battlement(K, u0, v0, u1, v1, y, col) {
    addBattlement(K.stone, u0, v0, u1, v1, y, col);
  }

  function curtain(K, side, s0, s1, col) {
    const { at, ang } = side;
    const n = Math.max(1, Math.round((s1 - s0) / 9));
    const w = (s1 - s0) / n;
    for (let i = 0; i < n; i++) {
      const sa = s0 + i * w;
      const [ua, va] = at(sa);
      const [ub, vb] = at(sa + w);
      const [um, vm] = at(sa + w / 2);
      const low = Math.min(K.G(ua, va), K.G(ub, vb));
      const top = Math.max(K.G(ua, va), K.G(ub, vb)) + WALL_H;
      const tone = 0.93 + 0.028 * ((i * 7) % 5);
      K.stone.box(um, low - 2, -vm, w + 0.3, top - low + 2, WALL_T, dim(col, tone), ang);
      K.stone.box(um, low - 2, -vm, w + 0.34, 4.6, WALL_T + 0.5, footing(col, tone * 0.92), ang);
      K.stone.box(um, top - 2.4, -vm, w + 0.34, 0.32, WALL_T + 0.36, dim(col, 1.07), ang); // string course under walk
      K.stone.box(um, top - 0.28, -vm, w + 0.34, 0.28, WALL_T + 0.5, dim(col, 1.05), ang); // walk flagstones
      if (i % 2 === 0) {
        const [pu, pv] = at(sa + w / 2, WALL_T / 2 + 0.3);
        K.stone.box(pu, low - 2, -pv, 1.7, (top - low) * 0.72 + 2, 0.9, dim(col, tone * 0.96), ang);
        K.stone.box(pu, low + (top - low) * 0.72, -pv, 1.7, 0.5, 0.6, dim(col, 1.04), ang);
      }
      battlement(K, ...at(sa, WALL_T / 2 - 0.06), ...at(sa + w, WALL_T / 2 - 0.06), top, col);
      const [ku, kv] = at(sa + w / 2, -WALL_T / 2 + 0.2);
      K.stone.box(ku, top, -kv, w + 0.3, 0.3, 0.4, dim(col, 0.98), ang);
      floor(K, um, vm, w / 2 + 0.15, WALL_T / 2, ang, top);
    }
  }

  function towerHead(K, side, s, size, y, col, flights, corner) {
    const { at, ang } = side;
    const [u, v] = at(s);
    const h = size / 2;
    const e = h + 0.24;
    const kerb = ([ku, kv]) => [ku, y, -kv];
    const gap = [WALK_FLIGHT_OFF - WALK_FLIGHT / 2 - 0.1, WALK_FLIGHT_OFF + WALK_FLIGHT / 2 + 0.1];
    K.stone.box(u, y - 0.9, -v, size + 1.1, 0.9, size + 1.1, dim(col, 1.05), ang);
    for (let k = -h + 0.6; k <= h - 0.5; k += 1.3)
      for (const sg of [-1, 1]) {
        const [au, av] = at(s + k, sg * (h + 0.35));
        const [bu, bv] = at(s + sg * (h + 0.35), k);
        K.stone.box(au, y - 1.5, -av, 0.5, 0.6, 0.5, dim(col, 0.9), ang);
        K.stone.box(bu, y - 1.5, -bv, 0.5, 0.6, 0.5, dim(col, 0.9), ang);
      }
    for (const sg of [-1, 1]) {
      if (corner && sg < 0) K.stone.box(...kerb(at(s, -e)), size + 0.5, 0.3, 0.4, dim(col, 0.98), ang);
      else battlement(K, ...at(s - e, sg * e), ...at(s + e, sg * e), y, col);
      if (flights.includes(sg)) {
        battlement(K, ...at(s + sg * e, -e), ...at(s + sg * e, gap[0]), y, col);
        battlement(K, ...at(s + sg * e, gap[1]), ...at(s + sg * e, e), y, col);
      } else battlement(K, ...at(s + sg * e, -e), ...at(s + sg * e, e), y, col);
    }
    floor(K, u, v, h + 0.5, h + 0.5, ang, y);
  }

  function arrowSlit(K, side, s, off, y, across) {
    const [u, v] = side.at(s, off);
    const a = side.ang + (across ? Math.PI / 2 : 0);
    K.stone.box(u, y, -v, 0.2, 2.1, 0.14, DARK, a);
    K.stone.box(u, y + 1.5, -v, 1, 0.2, 0.14, DARK, a);
  }

  function towerFlight(K, side, s, sg, size, rise, col) {
    const { at } = side;
    const foot = s + sg * (size / 2 + rise / PITCH + 0.4);
    const walk = K.G(...at(foot)) + WALL_H;
    const head = K.G(...at(s)) + WALL_H + rise;
    flight(K, ...at(foot, WALK_FLIGHT_OFF), ...at(s + sg * (size / 2 + 0.4), WALK_FLIGHT_OFF), walk, head, WALK_FLIGHT, walk - 0.3, col);
  }

  function wallTower(K, side, s, col, size, rise, flights, corner) {
    const { at, ang } = side;
    const [u, v] = at(s);
    const y = K.G(u, v);
    const head = y + WALL_H + rise;
    const slits = y + (WALL_H + rise) * 0.5 - 1;
    K.stone.box(u, y - 3, -v, size, head - y + 3, size, dim(col, 0.96), ang);
    K.stone.box(u, y - 3, -v, size + 0.7, 5.4, size + 0.7, footing(col, 0.9), ang);
    K.stone.box(u, y + WALL_H - 2.4, -v, size + 0.3, 0.32, size + 0.3, dim(col, 1.07), ang);
    for (const sg of [-1, 1]) {
      arrowSlit(K, side, s + sg * size * 0.22, size / 2 + 0.02, slits, false);
      arrowSlit(K, side, s + sg * (size / 2 + 0.02), size * 0.2, slits, true);
    }
    towerHead(K, side, s, size, head, col, flights, corner);
    for (const sg of flights) towerFlight(K, side, s, sg, size, rise, col);
    return head;
  }

  function groundStair(K, side, s, sg, col) {
    const { at, ang } = side;
    const inner = -WALL_T / 2 - FLIGHT_W / 2;
    const [lu, lv] = at(s, inner);
    const walk = K.G(...at(s)) + WALL_H;
    const [gu, gv] = at(s + sg * (1.6 + WALL_H / PITCH), inner);
    const ground = K.G(gu, gv);
    K.stone.box(lu, ground - 1.5, -lv, 3.2, walk - ground + 1.5, FLIGHT_W, dim(col, 0.95), ang);
    floor(K, lu, lv, 1.6, FLIGHT_W / 2, ang, walk);
    flight(K, gu, gv, ...at(s + sg * 1.6, inner), ground, walk, FLIGHT_W, ground - 1.5, col);
  }

  function gate(K, rng, side, s, col, G, great) {
    const { at, ang } = side;
    const [u, v] = at(s);
    const y = K.G(u, v);
    const reach = G.width / 2 + G.tower / 2;
    const top = y + WALL_H;
    for (const sg of [-1, 1]) {
      const head = wallTower(K, side, s + sg * reach, col, G.tower, G.rise, [sg]);
      if (!great) continue;
      const [fx, fz] = K.f.world(...at(s + sg * reach, G.tower * 0.3));
      placeStandard(K.kit, fx, head, fz, K.f.yaw, rng);
      groundStair(K, side, s + sg * (reach + G.tower / 2 + G.rise / PITCH + 3), sg, col);
    }
    // Vault spanning the full depth of the flanking towers; intentionally not registered as a deck so walkers passing
    // through the gate underneath are not lifted onto the bridge above.
    const deep = G.tower;
    K.stone.box(u, y + G.height, -v, G.width + 0.4, top - y - G.height, deep, dim(col, 0.92), ang);
    K.stone.box(u, top - 0.28, -v, G.width + 0.4, 0.28, deep + 0.2, dim(col, 1.05), ang);
    for (const off of [-1, 1]) {
      const [lu, lv] = at(s, off * (deep / 2 - 0.3));
      K.stone.box(lu, y + G.height - 0.5, -lv, G.width + 0.2, 0.5, 0.8, dim(col, 1.08), ang); // lintel
      const [mu, mv] = at(s, off * deep * 0.16);
      K.stone.box(mu, y + G.height - 0.02, -mv, 0.55, 0.03, 0.55, DARK, ang); // murder hole
    }
    for (const off of [-0.3, 0, 0.3]) {
      const [ru, rv] = at(s, off * deep);
      K.stone.box(ru, y + G.height - 0.36, -rv, G.width + 0.2, 0.36, 0.62, dim(col, 1.0), ang); // soffit rib
    }
    for (const sg of [-1, 1]) {
      const [hu, hv] = at(s + sg * (G.width / 2 - 0.55));
      const [ju, jv] = at(s + sg * (G.width / 2 - 0.25));
      const [du, dv] = at(s + sg * (G.width / 2 - 0.2), -WALL_T / 2 - 0.9 - G.width / 4);
      K.stone.box(hu, y + G.height - 1.5, -hv, 1.1, 1.1, deep - 0.2, dim(col, 0.98), ang);
      K.stone.box(ju, y, -jv, 0.5, G.height - 1.5, deep, dim(col, 1.02), ang);
      battlement(K, ...at(s - G.width / 2, sg * (deep / 2 - 0.3)), ...at(s + G.width / 2, sg * (deep / 2 - 0.3)), top, col);
      // Iron-bound timber door leaf swung open against the inner flank
      K.wood.box(du, y, -dv, 0.24, G.height - 0.7, G.width / 2, color(0x4a3626, 0.06, rng), ang);
      for (const hy of [0.8, G.height * 0.45, G.height - 1.6]) K.wood.box(du, y + hy, -dv, 0.3, 0.16, G.width / 2 + 0.04, IRON, ang);
    }
    addPortcullis(K.wood, {
      at,
      along: s,
      out: WALL_T / 2 - 0.4,
      angle: ang,
      y,
      width: G.width,
      height: G.height,
      grille: G.grille,
      color: IRON,
    });
  }

  function wallSide(K, rng, a, b, out, col, g, landward) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dir = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const side = {
      at: (s, off = 0) => [a[0] + dir[0] * s + out[0] * off, a[1] + dir[1] * s + out[1] * off],
      ang: Math.atan2(dir[1], dir[0]),
    };
    const n = Math.round(len / TOWER_GAP);
    const G = g?.great ? GREAT : LESSER;
    const gateAt = g && (g.side === 'back' || g.side === 'front' ? g.u - a[0] : g.v - a[1]);
    // Keep regular towers clear of a gate's flanking tower flights and interior ground stairs
    const clear = g ? G.width / 2 + G.tower + (g.great ? 46 : 22) : 0;
    let stops = [];
    for (let i = 0; i <= n; i++) stops.push((i / n) * len);
    if (g) stops = stops.filter(s => Math.abs(s - gateAt) > clear);
    stops.forEach((s, i) => {
      const last = i === stops.length - 1;
      const flights = [i > 0 ? -1 : 0, last ? 0 : 1].filter(Boolean);
      if (last && !landward) towerFlight(K, side, s, -1, LESSER.tower, LESSER.rise, col);
      else wallTower(K, side, s, col, LESSER.tower, LESSER.rise, flights, landward && (i === 0 || last));
    });
    if (g) gate(K, rng, side, gateAt, col, G, g.great);
    const blocks = stops.map(s => [s - LESSER.tower / 2, s + LESSER.tower / 2]);
    if (g) blocks.push([gateAt - G.width / 2 - G.tower, gateAt + G.width / 2 + G.tower]);
    blocks.sort((p, q) => p[0] - q[0]);
    for (let i = 0; i < blocks.length - 1; i++) curtain(K, side, blocks[i][1] - 0.4, blocks[i + 1][0] + 0.4, col);
  }

  // A port's great walls close on its quay (the sides start 6 m in from it); an inland town's (`p.inland`) run round all four
  // sides, its front wall at v 0 with corner towers and its gate like the back's.
  function greatWalls(K, rng, col) {
    const p = K.p;
    const gateOn = side => p.gates.find(q => q.side === side);
    const front = p.inland ? 0 : 6;
    wallSide(K, rng, [-p.half, front], [-p.half, p.depth], [-1, 0], col, gateOn('left'));
    wallSide(K, rng, [p.half, front], [p.half, p.depth], [1, 0], col, gateOn('right'));
    wallSide(K, rng, [-p.half, p.depth], [p.half, p.depth], [0, 1], col, gateOn('back'), true);
    if (p.inland) wallSide(K, rng, [-p.half, 0], [p.half, 0], [0, -1], col, gateOn('front'), true);
  }

  return { battlement, flight, floor, greatGateMouth, greatWalls };
}
