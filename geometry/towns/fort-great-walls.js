/**
 * Walkable monumental city walls: high thick stone curtains with battlements and buttresses, square towers with corbelled
 * heads reached by flights of steps from the walk, interior stairs up from the ground, and vaulted gatehouses with
 * lintels, soffit ribs, murder holes, raised portcullises, and iron-bound timber doors. Every walk, tower head and
 * stair flight registers a walkable deck so visitors can walk the whole rampart circuit. Worker-safe.
 *
 * ```js
 * const { greatWalls, greatGateMouth } = createGreatWalls(),
 *   fort = createCityFortification({ shapes: createUnitShapes(), greatWalls, greatGateMouth }),
 *   plan = { yaw: 0, half: 80, depth: 140, wall: 0xb0a088, inland: true, wallWalk: true, gates: [{ side: 'back', u: 0, great: true }] };
 * const town = fort.cityKit({ id: 'town', decks: [], grid: new Map(), ground: groundAt }, townFrame({ id: 'town', plan, x: 0, z: 0, water: 0 }));
 * fort.cityWalls(town, mulberry32(42));
 * ```
 *
 * @level place
 * @need city walls so thick that people walk along their tops, with great gatehouses
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { C as defaultColor } from '../builder/primitives.js';
import { addBattlement, addPortcullis, COURSE_LAP, LAP, SUNK } from './fort-parts.js';
import { addRampDeck } from '../ground/ramp-deck.js';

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
  addRamp = (K, u0, v0, u1, v1, y0, y1, width) => addRampDeck(K.sp.decks, K.f.world, { u0, v0, u1, v1, y0, y1, width }),
} = {}) {
  const footing = (col, k) => dim([col[0], col[1] * 0.93, col[2] * 0.84], k);

  function floor(K, u, v, hx, hz, rot, y) {
    const [x, z] = K.f.world(u, v);
    const a = K.f.yaw + rot;
    K.sp.decks.push({ x, z, hx, hz, c: Math.cos(a), s: Math.sin(a), y });
    markWall(K.sp, x, z, hx, hz, a);
  }

  function flight(kit, u0, v0, u1, v1, y0, y1, width, base, col) {
    const len = Math.hypot(u1 - u0, v1 - v0);
    const ang = Math.atan2(v1 - v0, u1 - u0);
    const n = Math.max(1, Math.round((y1 - y0) / STEP));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const top = y0 + ((i + 1) / n) * (y1 - y0);
      kit.stone.box(
        u0 + (u1 - u0) * t,
        base,
        -(v0 + (v1 - v0) * t),
        len / n + LAP,
        top - base,
        width,
        dim(col, 0.9 + 0.05 * ((i * 5) % 3)),
        ang,
      );
    }
    addRamp(kit, u0, v0, u1, v1, y0, y1, width);
  }

  function battlement(K, u0, v0, u1, v1, y, col) {
    addBattlement(K.stone, { u0, v0, u1, v1, y, color: col });
  }

  function curtain(kit, side, s0, s1, col) {
    const { at, ang } = side;
    const n = Math.max(1, Math.round((s1 - s0) / 9));
    const pieceLength = (s1 - s0) / n;
    for (let i = 0; i < n; i++) {
      const pieceStart = s0 + i * pieceLength;
      const [ua, va] = at(pieceStart);
      const [ub, vb] = at(pieceStart + pieceLength);
      const [middleU, middleV] = at(pieceStart + pieceLength / 2);
      const low = Math.min(kit.G(ua, va), kit.G(ub, vb));
      const top = Math.max(kit.G(ua, va), kit.G(ub, vb)) + WALL_H;
      const tone = 0.93 + 0.028 * ((i * 7) % 5);
      kit.stone.box(middleU, low - 2, -middleV, pieceLength + LAP, top - low + 2 - SUNK, WALL_T, dim(col, tone), ang);
      kit.stone.box(middleU, low - 2, -middleV, pieceLength + LAP, 4.6, WALL_T + 0.5, footing(col, tone * 0.92), ang);
      kit.stone.box(middleU, top - 2.4, -middleV, pieceLength + COURSE_LAP, 0.32, WALL_T + 0.36, dim(col, 1.07), ang); // string course under walk
      kit.stone.box(middleU, top - 0.28, -middleV, pieceLength + COURSE_LAP, 0.28, WALL_T + 0.5, dim(col, 1.05), ang); // walk flagstones
      if (i % 2 === 0) {
        const [pu, pv] = at(pieceStart + pieceLength / 2, WALL_T / 2 + 0.3);
        kit.stone.box(pu, low - 2, -pv, 1.7, (top - low) * 0.72 + 2, 0.9, dim(col, tone * 0.96), ang);
        kit.stone.box(pu, low + (top - low) * 0.72, -pv, 1.7, 0.5, 0.6, dim(col, 1.04), ang);
      }
      battlement(kit, ...at(pieceStart, WALL_T / 2 - 0.06), ...at(pieceStart + pieceLength, WALL_T / 2 - 0.06), top, col);
      const [ku, kv] = at(pieceStart + pieceLength / 2, -WALL_T / 2 + 0.2);
      kit.stone.box(ku, top, -kv, pieceLength + LAP, 0.3, 0.4, dim(col, 0.98), ang);
      floor(kit, middleU, middleV, pieceLength / 2 + 0.15, WALL_T / 2, ang, top);
    }
  }

  function towerHead(kit, side, along, size, y, col, flights, corner) {
    const { at, ang } = side;
    const [u, v] = at(along);
    const half = size / 2;
    const edge = half + 0.24;
    const kerb = ([ku, kv]) => [ku, y, -kv];
    const gap = [WALK_FLIGHT_OFF - WALK_FLIGHT / 2 - 0.1, WALK_FLIGHT_OFF + WALK_FLIGHT / 2 + 0.1];
    kit.stone.box(u, y - 0.9, -v, size + 1.1, 0.9, size + 1.1, dim(col, 1.05), ang);
    for (let k = -half + 0.6; k <= half - 0.5; k += 1.3)
      for (const sg of [-1, 1]) {
        const [au, av] = at(along + k, sg * (half + 0.35));
        const [bu, bv] = at(along + sg * (half + 0.35), k);
        kit.stone.box(au, y - 1.5, -av, 0.5, 0.6, 0.5, dim(col, 0.9), ang);
        kit.stone.box(bu, y - 1.5, -bv, 0.5, 0.6, 0.5, dim(col, 0.9), ang);
      }
    for (const sg of [-1, 1]) {
      if (corner && sg < 0) kit.stone.box(...kerb(at(along, -edge)), size + 0.5, 0.3, 0.4, dim(col, 0.98), ang);
      else battlement(kit, ...at(along - edge, sg * edge), ...at(along + edge, sg * edge), y, col);
      if (flights.includes(sg)) {
        battlement(kit, ...at(along + sg * edge, -edge), ...at(along + sg * edge, gap[0]), y, col);
        battlement(kit, ...at(along + sg * edge, gap[1]), ...at(along + sg * edge, edge), y, col);
      } else battlement(kit, ...at(along + sg * edge, -edge), ...at(along + sg * edge, edge), y, col);
    }
    floor(kit, u, v, half + 0.5, half + 0.5, ang, y);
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
    flight(K, ...at(foot, WALK_FLIGHT_OFF), ...at(s + sg * (size / 2 + 0.55), WALK_FLIGHT_OFF), walk, head, WALK_FLIGHT, walk - 0.3, col);
  }

  function wallTower(kit, side, along, col, size, rise, flights, corner) {
    const { at, ang } = side;
    const [u, v] = at(along);
    const y = kit.G(u, v);
    const head = y + WALL_H + rise;
    const slits = y + (WALL_H + rise) * 0.5 - 1;
    kit.stone.box(u, y - 3, -v, size, head - y + 3 - SUNK, size, dim(col, 0.96), ang);
    kit.stone.box(u, y - 3, -v, size + 0.7, 5.4, size + 0.7, footing(col, 0.9), ang);
    kit.stone.box(u, y + WALL_H - 2.4, -v, size + 0.3, 0.32, size + 0.3, dim(col, 1.07), ang);
    for (const sg of [-1, 1]) {
      arrowSlit(kit, side, along + sg * size * 0.22, size / 2 + 0.02, slits, false);
      arrowSlit(kit, side, along + sg * (size / 2 + 0.02), size * 0.2, slits, true);
    }
    towerHead(kit, side, along, size, head, col, flights, corner);
    for (const sg of flights) towerFlight(kit, side, along, sg, size, rise, col);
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

  function gate(kit, rng, side, along, col, measures, great) {
    const { at, ang } = side;
    const [u, v] = at(along);
    const y = kit.G(u, v);
    const reach = measures.width / 2 + measures.tower / 2;
    const top = y + WALL_H;
    for (const sg of [-1, 1]) {
      const head = wallTower(kit, side, along + sg * reach, col, measures.tower, measures.rise, [sg]);
      if (!great) continue;
      const [fx, fz] = kit.f.world(...at(along + sg * reach, measures.tower * 0.3));
      placeStandard(kit.kit, fx, head, fz, kit.f.yaw, rng);
      groundStair(kit, side, along + sg * (reach + measures.tower / 2 + measures.rise / PITCH + 3), sg, col);
    }
    // Vault spanning the full depth of the flanking towers; intentionally not registered as a deck so walkers passing
    // through the gate underneath are not lifted onto the bridge above.
    const deep = measures.tower;
    kit.stone.box(u, y + measures.height, -v, measures.width + 0.4, top - y - measures.height - SUNK, deep - 2 * SUNK, dim(col, 0.92), ang);
    kit.stone.box(u, top - 0.28, -v, measures.width + 0.2, 0.28, deep + 0.2, dim(col, 1.05), ang);
    for (const off of [-1, 1]) {
      const [lu, lv] = at(along, off * (deep / 2 - 0.3));
      kit.stone.box(lu, y + measures.height - 0.5, -lv, measures.width + 0.2, 0.5, 0.8, dim(col, 1.08), ang); // lintel
      const [mu, mv] = at(along, off * deep * 0.16);
      kit.stone.box(mu, y + measures.height - 0.02, -mv, 0.55, 0.03, 0.55, DARK, ang); // murder hole
    }
    for (const off of [-0.3, 0, 0.3]) {
      const [ru, rv] = at(along, off * deep);
      kit.stone.box(ru, y + measures.height - 0.36, -rv, measures.width + 0.2, 0.36, 0.62, dim(col, 1.0), ang); // soffit rib
    }
    for (const sg of [-1, 1]) {
      const [hu, hv] = at(along + sg * (measures.width / 2 - 0.55));
      const [ju, jv] = at(along + sg * (measures.width / 2 - 0.25));
      const [du, dv] = at(along + sg * (measures.width / 2 - 0.2), -WALL_T / 2 - 0.9 - measures.width / 4);
      kit.stone.box(hu, y + measures.height - 1.5, -hv, 1.1, 1.1, deep - 0.2, dim(col, 0.98), ang);
      kit.stone.box(ju, y, -jv, 0.5, measures.height - 1.5, deep, dim(col, 1.02), ang);
      battlement(
        kit,
        ...at(along - measures.width / 2, sg * (deep / 2 - 0.3)),
        ...at(along + measures.width / 2, sg * (deep / 2 - 0.3)),
        top,
        col,
      );
      // Iron-bound timber door leaf swung open against the inner flank
      kit.wood.box(du, y, -dv, 0.24, measures.height - 0.7, measures.width / 2, color(0x4a3626, 0.06, rng), ang);
      for (const hy of [0.8, measures.height * 0.45, measures.height - 1.6])
        kit.wood.box(du, y + hy, -dv, 0.3, 0.16, measures.width / 2 + 0.04, IRON, ang);
    }
    addPortcullis(kit.wood, {
      at,
      along,
      out: WALL_T / 2 - 0.4,
      angle: ang,
      y,
      width: measures.width,
      height: measures.height,
      grille: measures.grille,
      color: IRON,
    });
  }

  // `ends`: at which of its two ends the wall has a tower of its own; at the others stands that of the wall it meets.
  function wallSide(kit, rng, a, b, out, col, gateway, ends) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dir = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const side = {
      at: (s, off = 0) => [a[0] + dir[0] * s + out[0] * off, a[1] + dir[1] * s + out[1] * off],
      ang: Math.atan2(dir[1], dir[0]),
    };
    const n = Math.round(len / TOWER_GAP);
    const measures = gateway?.great ? GREAT : LESSER;
    const gateAt = gateway && (gateway.side === 'back' || gateway.side === 'front' ? gateway.u - a[0] : gateway.v - a[1]);
    // Keep regular towers clear of a gate's flanking tower flights and interior ground stairs
    const clear = gateway ? measures.width / 2 + measures.tower + (gateway.great ? 46 : 22) : 0;
    let stops = [];
    for (let i = 0; i <= n; i++) stops.push((i / n) * len);
    if (gateway) stops = stops.filter(s => Math.abs(s - gateAt) > clear);
    stops.forEach((s, i) => {
      const last = i === stops.length - 1;
      const flights = [i > 0 ? -1 : 0, last ? 0 : 1].filter(Boolean);
      if ((last && !ends[1]) || (!i && !ends[0])) for (const sg of flights) towerFlight(kit, side, s, sg, LESSER.tower, LESSER.rise, col);
      else wallTower(kit, side, s, col, LESSER.tower, LESSER.rise, flights, ends[0] && ends[1] && (i === 0 || last));
    });
    if (gateway) gate(kit, rng, side, gateAt, col, measures, gateway.great);
    const blocks = stops.map(s => [s - LESSER.tower / 2, s + LESSER.tower / 2]);
    if (gateway) blocks.push([gateAt - measures.width / 2 - measures.tower, gateAt + measures.width / 2 + measures.tower]);
    blocks.sort((p, q) => p[0] - q[0]);
    for (let i = 0; i < blocks.length - 1; i++) curtain(kit, side, blocks[i][1] - 0.4, blocks[i + 1][0] + 0.4, col);
  }

  // A port's great walls close on its quay (the sides start 6 m in from it); an inland town's (`p.inland`) run round all four
  // sides, its front wall at v 0 with corner towers and its gate like the back's.
  function greatWalls(K, rng, col) {
    const p = K.p;
    const gateOn = side => p.gates.find(q => q.side === side);
    const front = p.inland ? 0 : 6;
    wallSide(K, rng, [-p.half, front], [-p.half, p.depth], [-1, 0], col, gateOn('left'), [!p.inland, false]);
    wallSide(K, rng, [p.half, front], [p.half, p.depth], [1, 0], col, gateOn('right'), [!p.inland, false]);
    wallSide(K, rng, [-p.half, p.depth], [p.half, p.depth], [0, 1], col, gateOn('back'), [true, true]);
    if (p.inland) wallSide(K, rng, [-p.half, 0], [p.half, 0], [0, -1], col, gateOn('front'), [true, true]);
  }

  return { battlement, flight, floor, greatGateMouth, greatWalls };
}
