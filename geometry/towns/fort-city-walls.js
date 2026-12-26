/**
 * A plan's optional `lowWall` is its enclosure height in metres. It keeps a plain stone coping and square gate towers.
 * Town-frame fortifications: crenellated curtain walls with round or square towers and arched or lintel gates (a plan's
 * `round` gives round towers and arched gates, its `squareTowers` square towers on such a wall), of one masonry or a stone core
 * faced in brick (its `facing`, `fort-wall-face.js`), masoned walled courts with stepped plinths, masonry lifts, putlog holes, counterforts and arched gateways, and arched quay
 * gates; a plan's `towerFires` sets a watch fire on every curtain tower's top (`K.doors`; not on `wallWalk` great walls).
 * Builds on `land-town-ground.js`'s `gateFrame`, `fort-parts.js` and a house kit's arch primitives. Worker-safe.
 * @module
 */

import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { GB } from '../builder/builder.js';
import { createHouseKit } from './house-kit.js';
import { gateFrame } from './land-town-ground.js';
import { C as defaultColor, createUnitShapes, TRS as defaultTransform } from '../builder/primitives.js';
import { addRoundTower, CITY_WALL } from './fort-parts.js';
import { enclosureSide } from './fort-enclosure.js';
import { wallFace } from './fort-wall-face.js';
import { createGreatWalls } from './fort-great-walls.js';

export { CITY_WALL };

const { height: WALL_H, thickness: WALL_T, tower: TOWER, gate: GATE, gateHead: GATE_HEAD } = CITY_WALL;
const { courtThickness: COURT_T, parapetThickness: PARAPET_T } = CITY_WALL;
const GATE_SPRING = 3.4, // arch spring height above ground on a round-towered wall, metres
  GATE_POINT = 0.3; // pointed arch crown lift ratio
const GATE_LIT = { out: 1.8, side: 1.2, down: 3.6, clear: 4.2 }; // gate brazier & lantern offsets in metres
const COURT_LIT = { side: 1.6, out: 2.2, lamp: 3.3 };
const TOWER_FLOOR = { round: 0.3, square: 0.5 }; // a tower's top floor over its shaft (a round head's lip, square trim), metres
const COURT_BAY = 7, // spacing between interior counterforts in metres
  COURT_WALK = 1.7, // walk depth below parapet top in metres
  MERLON = 1.3,
  CRENEL = 0.8,
  CRENEL_SILL = 0.9,
  PLINTH = 1.1,
  COURT_GATE = 3, // half-width of court gateway in metres
  PIER = 1.5,
  PUTLOG = 0.16;
const LIFTS = [0, 0.38, 0.72], // masonry lift boundaries as shares of height between plinth and walk
  SOOT = [0.05, 0.045, 0.04];

/**
 * Creates a town-frame fortification kit bound to a world's ground sampler, collision hooks, unit shapes, and house-kit
 * arch builders. All dependencies have generic defaults so the kit works out of the box in standalone worlds and demos.
 * @param {object} [options] - World bindings.
 * @param {(x: number, z: number) => number} [options.ground] - Ground height function `(x, z) => y` in metres.
 * @param {(space: object, x: number, z: number, hx: number, hz: number, rot?: number) => void} [options.addBox] - Collider registration hook.
 * @param {(space: object, x: number, z: number, hx: number, hz: number, rot?: number) => void} [options.markWall] - Wall footprint map-mark hook.
 * @param {object} [options.shapes] - Unit geometry shapes (`createUnitShapes`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {typeof GB} [options.Builder] - Geometry builder class.
 * @param {object} [options.houseKit] - Optional house kit (`createHouseKit`) supplying `archOpening`, `archRing`, `facePut`, and `kitNew` defaults.
 * @param {Function} [options.archOpening] - House kit `archOpening` function (overrides `options.houseKit.archOpening`).
 * @param {Function} [options.archRing] - House kit `archRing` function (overrides `options.houseKit.archRing`).
 * @param {Function} [options.facePut] - House kit `facePut` function (overrides `options.houseKit.facePut`).
 * @param {Function} [options.kitNew] - House kit `kitNew` factory for city sub-builders (overrides `options.houseKit.kitNew`).
 * @param {Function} [options.greatWalls] - Walkable great-walls builder (defaults to `createGreatWalls`).
 * @param {Function} [options.greatGateMouth] - Walkable great-wall gate mouth dimensions helper.
 * @returns {{
 *   cityKit: (space: object, frame: object) => object,
 *   cityWalls: (K: object, rng?: () => number) => void,
 *   courtWall: (K: object, u: number, v: number, w: number, d: number, h: number, col: number[], deep?: number, gateSide?: number) => void,
 *   quayGate: (K: object, u: number, v: number, y: number) => void,
 *   curtain: (K: object, u0: number, v0: number, u1: number, v1: number, col: number[]) => void,
 *   gateHead: (K: object, u: number, v: number, col: number[]) => void,
 *   roundTower: (K: object, u: number, v: number, col: number[], h: number, size: number, deep: number) => void,
 *   tower: (K: object, u: number, v: number, col: number[], h?: number, size?: number, deep?: number) => void,
 *   ownGateMouth: (plan: object) => { open: number, front: number, head: number },
 *   noteGate: (K: object, gate: object, mouth: { open: number, front: number, head: number }) => void,
 * }}
 */
export function createCityFortification(options = {}) {
  const ground = options.ground ?? (() => 0);
  const addBox = options.addBox ?? (() => {});
  const markWall = options.markWall ?? (() => {});
  const shapes = options.shapes ?? createUnitShapes();
  const color = options.color ?? defaultColor;
  const transform = options.transform ?? defaultTransform;
  const Builder = options.Builder ?? GB;
  const houseKit = options.houseKit ?? null;
  let houseKitFallback = null;
  const fallbackKit = () => (houseKitFallback ??= createHouseKit({ shapes }));
  const archOpening = options.archOpening ?? houseKit?.archOpening ?? fallbackKit().archOpening;
  const archRing = options.archRing ?? houseKit?.archRing ?? fallbackKit().archRing;
  const facePut = options.facePut ?? houseKit?.facePut ?? fallbackKit().facePut;
  const kitNew = options.kitNew ?? houseKit?.kitNew ?? fallbackKit().kitNew;
  const defaultGreat = options.greatWalls && options.greatGateMouth ? null : createGreatWalls({ markWall, color });
  const greatWalls = options.greatWalls ?? defaultGreat.greatWalls;
  const greatGateMouth = options.greatGateMouth ?? defaultGreat.greatGateMouth;

  function cityKit(space, frame) {
    const M = new THREE.Matrix4().makeRotationY(frame.yaw).setPosition(frame.x, 0, frame.z);
    const stone = new Builder();
    const grey = new Builder();
    const wood = new Builder();
    const rock = new Builder();
    const orders = [];
    stone.M = grey.M = wood.M = rock.M = M;
    return {
      orders,
      glow: (shape, size, hex, intensity, at, ry = 0) => orders.push({ glow: { shape, size, hex, intensity, at, ry } }),
      wash: (spots, col) => orders.push({ wash: { spots, col } }),
      doors: [],
      sp: space,
      f: frame,
      p: frame.plan,
      stone,
      grey,
      wood,
      rock,
      kit: kitNew(),
      Y: (u, v) => space.ground(...frame.world(u, v)),
      G: (u, v) => ground(...frame.world(u, v)),
      solid: (u, v, hx, hz, rot = 0) => addBox(space, ...frame.world(u, v), hx, hz, frame.yaw + rot),
    };
  }

  function wallSolid(K, u, v, hx, hz, rot = 0) {
    K.solid(u, v, hx, hz, rot);
    markWall(K.sp, ...K.f.world(u, v), hx, hz, K.f.yaw + rot);
  }

  const partKit = (K, own) => (own ? Object.assign(Object.create(K), own) : K);

  function curtain(kit, u0, v0, u1, v1, col) {
    kit.onCurtain?.(u0, v0, u1, v1, WALL_T); // The uninterrupted run between towers, before it is split into masonry bays.
    const len = Math.hypot(u1 - u0, v1 - v0),
      n = Math.max(1, Math.round(len / 9)),
      ang = Math.atan2(v1 - v0, u1 - u0), // aligns the frame's local X axis along the run (where local Z is -v)
      defaultFace = wallFace(kit, col, color);
    for (let i = 0; i < n; i++) {
      const t0 = i / n,
        t1 = (i + 1) / n,
        ua = u0 + (u1 - u0) * t0,
        va = v0 + (v1 - v0) * t0,
        ub = u0 + (u1 - u0) * t1,
        vb = v0 + (v1 - v0) * t1,
        middleU = (ua + ub) / 2,
        middleV = (va + vb) / 2,
        low = Math.min(kit.Y(ua, va), kit.Y(ub, vb)),
        top = Math.max(kit.Y(ua, va), kit.Y(ub, vb)) + WALL_H,
        w = len / n + 0.3,
        own = kit.curtainPart?.({ u0, v0, u1, v1, ua, va, ub, vb, um: middleU, vm: middleV, w, ang, i, n }),
        B = partKit(kit, own),
        face = own ? wallFace(B, col, color) : defaultFace;
      B.stone.box(middleU, low - 2, -middleV, w, top - low + 2, WALL_T, dim(col, 0.93 + 0.14 * ((i * 7) % 5) * 0.2), ang);
      face.footing(middleU, low, -middleV, w, WALL_T, ang);
      face.trim.box(middleU, top, -middleV, w + 0.2, 0.35, WALL_T + 0.5, dim(face.col, 1.06), ang);
      for (let m = -w / 2 + 1; m < w / 2; m += 2.3)
        face.trim.box(middleU + Math.cos(ang) * m, top + 0.35, -middleV + Math.sin(ang) * m * -1, 1.3, 1.1, WALL_T + 0.5, face.col, ang);
      wallSolid(B, middleU, middleV, w / 2, WALL_T / 2, ang);
    }
  }

  function roundTower(K, u, v, col, h, size, deep) {
    const y = K.Y(u, v);
    addRoundTower(K.stone, { x: u, y, z: -v, diameter: size, height: h, deep, color: col, cylinder: shapes.cyl16, transform, loops: 4 });
    wallSolid(K, u, v, size / 2, size / 2);
    return y + h + TOWER_FLOOR.round;
  }

  // A plan's `squareTowers` keeps square towers on a wall whose `round` gives it arched gates and mud brick. Returns the height
  // of the tower's top floor.
  function tower(kit, u, v, col, height = WALL_H + 4.2, size = TOWER, deep = 3) {
    if ((kit.p.round || kit.p.roundTowers) && !kit.p.squareTowers && !kit.p.lowWall) return roundTower(kit, u, v, col, height, size, deep);
    const y = kit.Y(u, v);
    const face = wallFace(kit, col, color);
    kit.stone.box(u, y - deep, -v, size, height + deep, size, dim(col, 0.96));
    face.footing(u, y, -v, size, size);
    face.band(u, y, height, -v, size, size);
    face.trim.box(u, y + height, -v, size + 0.7, 0.5, size + 0.7, dim(face.col, 1.06));
    for (let k = -1; k <= 1; k++)
      for (const s of [-1, 1]) {
        face.trim.box(u + k * (size / 2 - 0.6), y + height + 0.5, -v + s * (size / 2 + 0.05), 1.5, 1.2, 0.6, face.col);
        face.trim.box(u + s * (size / 2 + 0.05), y + height + 0.5, -v + k * (size / 2 - 0.6), 0.6, 1.2, 1.5, face.col);
      }
    for (const s of [-1, 1]) kit.stone.box(u + s * (size / 2 + 0.02), y + height * 0.62, -v, 0.12, 1.5, 0.5, [0.03, 0.028, 0.025]);
    wallSolid(kit, u, v, size / 2, size / 2);
    return y + height + TOWER_FLOOR.square;
  }

  // the wall over a passage between two towers with a flat head, its lintel a lighter band; the wall runs along v
  function gateHead(K, u, v, col) {
    const y = K.Y(u, v);
    K.stone.box(u, y + GATE_HEAD, -v, CITY_WALL.gatehouseThickness, WALL_H - 2.4, GATE + 0.6, dim(col, 0.9));
    K.stone.box(u, y + 5.2, -v, WALL_T + 1, 0.5, GATE + 0.2, dim(col, 1.08));
  }
  function gateArch(K, u, v, y, ang, col) {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const put = (gb, geo, cl, x, yy, out, sx, sy, sz, rz = 0, rx = 0) =>
      gb.add(geo, cl, transform(u + x * c + out * s, yy, -v - x * s + out * c, sx, sy, sz, ang, rx, rz));
    archOpening(
      K.stone,
      K.stone,
      put,
      dim(col, 0.9),
      dim(col, 1.1),
      0,
      y + GATE_SPRING,
      GATE / 2 - 0.3,
      0,
      WALL_T + 0.6,
      GATE_POINT,
      GATE / 2 + 0.2,
      y + WALL_H + 1.2,
    );
  }

  function doorLeaves(K, u, v, y, dir, ang, ajar, height = 5.1) {
    for (const sd of [-1, 1]) {
      if (ajar && sd < 0) {
        const along = (GATE / 2 - 0.3) / 2;
        K.wood.box(u - dir[0] * along, y, -(v - dir[1] * along), GATE / 2 - 0.3, height, 0.22, color(0x4a3626), ang);
        continue;
      }
      const du = dir[0] * sd * (GATE / 2 - 0.25) - dir[1] * 1.9;
      const dv = dir[1] * sd * (GATE / 2 - 0.25) + dir[0] * 1.9;
      K.wood.box(u + du, y, -(v + dv), 0.22, height, 3.6, color(0x4a3626), ang);
    }
  }

  function wallSide(kit, a, b, col, gate, skipStart = false) {
    if (kit.p.lowWall) return enclosureSide(kit, { start: a, end: b, color: col, gate, wallSolid, doorLeaves, tower });
    const gateAt = gate?.at;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dir = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const stops = [0];
    const n = Math.round(len / 72);
    for (let i = 1; i < n; i++) stops.push((i / n) * len);
    stops.push(len);
    if (gateAt !== undefined) {
      for (let i = stops.length - 2; i > 0; i--) if (Math.abs(stops[i] - gateAt) < 30) stops.splice(i, 1);
      stops.push(gateAt - GATE / 2 - TOWER / 2, gateAt + GATE / 2 + TOWER / 2);
      stops.sort((p, q) => p - q);
    }
    const at = s => [a[0] + dir[0] * s, a[1] + dir[1] * s],
      kitOf = part => partKit(kit, gate && kit.gatePart?.(gate, part));
    for (let i = 0; i < stops.length; i++) {
      const stop = stops[i],
        isGateTower = gateAt !== undefined && Math.abs(Math.abs(stop - gateAt) - (GATE + TOWER) / 2) < 0.01;
      if (!(skipStart && i === 0)) {
        const top = tower(isGateTower ? kitOf(stop < gateAt ? -1 : 1) : kit, ...at(stop), col, isGateTower ? WALL_H + 6.5 : undefined);
        if (kit.p.towerFires) kit.doors.push({ lamps: [], fires: [[...at(stop), top]] }); // a brazier on its top, inside the merlons
      }
      if (i === stops.length - 1) break;
      const next = stops[i + 1];
      if (gateAt !== undefined && stop < gateAt && next > gateAt) {
        const [u, v] = at(gateAt),
          ang = Math.atan2(dir[1], dir[0]),
          y = kit.Y(u, v);
        if (kit.p.round || kit.p.roundTowers) gateArch(kit, u, v, y, ang, col);
        else {
          kit.stone.box(u, y + GATE_HEAD, -v, GATE + 0.6, WALL_H - 3.6, WALL_T + 0.6, dim(col, 0.9), ang);
          kit.stone.box(u, y + 5.2, -v, GATE + 0.2, 0.5, WALL_T + 1, dim(col, 1.08), ang);
        }
        doorLeaves(kitOf('leaves'), u, v, y, dir, ang, gate.ajar);
      } else curtain(kit, ...at(stop + TOWER / 2 - 0.4), ...at(next - TOWER / 2 + 0.4), col);
    }
  }

  const ownGateMouth = p => ({
    open: GATE / 2,
    front: p.lowWall ? 2.2 : TOWER / 2,
    head: p.round || p.roundTowers ? GATE_SPRING + (GATE / 2 - 0.3) * (1 + GATE_POINT) : GATE_HEAD,
  });

  function noteGate(kit, g, mouth) {
    const opening = gateFrame(kit.p, g);
    const [ou, ov] = opening.out;
    const across = mouth.open + GATE_LIT.side;
    const fires = [];
    for (const out of [1, -1])
      for (const s of [-1, 1]) {
        const d = out * (mouth.front + GATE_LIT.out);
        fires.push([opening.u + ou * d - ov * s * across, opening.v + ov * d + ou * s * across]);
      }
    const head = kit.Y(opening.u, opening.v) + mouth.head;
    // Keep hanging gate lanterns clear of walkers, riders and carts under lower lintel gates.
    const drop = Math.min(GATE_LIT.down, Math.max(0.6, mouth.head - GATE_LIT.clear));
    kit.doors.push({ lamps: kit.p.lowWall ? [] : [[opening.u, opening.v, head - drop, drop, 0]], fires });
  }

  function outlineWalls(kit) {
    const plan = kit.p,
      col = color(plan.wall);
    for (let i = 0; i < plan.outline.length; i++) {
      if (plan.outline[i].open) continue; // a leg with no wall: a port's open water face
      const leg = plan.outline[i],
        [ax, av] = leg.a,
        [bx, bv] = leg.b,
        dx = bx - ax,
        dv = bv - av,
        length = Math.hypot(dx, dv),
        gate = plan.gates.find(one => one.side === leg.gate);
      let at;
      if (gate?.at) at = Math.max(0, Math.min(length, ((gate.at[0] - ax) * dx + (gate.at[1] - av) * dv) / length));
      wallSide(kit, leg.a, leg.b, col, gate && { at, ajar: gate.ajar, side: gate.side }, i > 0 && !plan.outline[i - 1].open);
    }
  }

  function cityWalls(kit, rng) {
    const plan = kit.p;
    const col = color(plan.wall);
    const front = plan.inland ? 0 : 6;
    const gate = (side, at) => {
      const g = plan.gates.find(one => one.side === side);
      return g && { at: at(g), ajar: g.ajar, side: g.side };
    };
    for (const g of plan.gates) noteGate(kit, g, plan.wallWalk ? greatGateMouth(g) : ownGateMouth(plan));
    if (plan.outline) return outlineWalls(kit);
    if (plan.wallWalk) return greatWalls(kit, rng, col);
    // The left, right and back walls, and the front where the town has no quay, each with its gate if it has one.
    const sides = [
      [[-plan.half, front], [-plan.half, plan.depth], 'left', g => g.v - front],
      [[plan.half, front], [plan.half, plan.depth], 'right', g => g.v - front],
      [[-plan.half, plan.depth], [plan.half, plan.depth], 'back', g => g.u + plan.half],
      ...(plan.inland ? [[[-plan.half, 0], [plan.half, 0], 'front', g => g.u + plan.half]] : []),
    ];
    for (const [a, b, side, at] of sides) wallSide(kit, a, b, col, gate(side, at));
  }

  function courtRun(kit, a, b, top, foot, col, from, to, seed) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const n = [d[1], -d[0]];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const at = (s, o) => [a[0] + d[0] * s + n[0] * o, a[1] + d[1] * s + n[1] * o];
    const box = (s, o, y, sx, sy, sz, c) => {
      const [u, v] = at(s, o);
      kit.stone.box(u, y, -v, sx, sy, sz, c, ang);
    };
    const walk = top - COURT_WALK;
    const face = COURT_T / 2;
    const edge = face - PARAPET_T / 2;
    const bays = Math.max(1, Math.round((to - from) / COURT_BAY));
    const step = (to - from) / bays;
    const merlons = Math.max(1, Math.round(step / (MERLON + CRENEL)));
    for (let i = 0; i < bays; i++) {
      const pieceStart = from + i * step;
      const pieceMiddle = pieceStart + step / 2;
      const pieceLength = step + 0.02;
      const k = (i * 7 + seed * 3) % 5;
      const tone = dim(col, 0.9 + 0.035 * k);
      const sampleGround = o => Math.min(Math.max(kit.Y(...at(pieceMiddle, o)), foot), walk - 3);
      const gOut = sampleGround(face + 1.2);
      const gIn = sampleGround(-face - 1.2);
      const base = Math.max(gOut, gIn) + PLINTH;
      // Stepped plinth following ground height on each face
      for (const [o, g] of [
        [face, gOut],
        [-face, gIn],
      ]) {
        box(pieceMiddle, o, foot, pieceLength, g + PLINTH - foot, 0.8, dim(col, 0.8));
        box(pieceMiddle, o, g + PLINTH, pieceLength, 0.22, 0.42, dim(col, 0.86));
      }
      // Wall built in masonry lifts with putlog scaffolding holes along each lift seam
      LIFTS.forEach((share, j) => {
        const y0 = j ? base + (walk - base) * share : foot;
        const y1 = j + 1 < LIFTS.length ? base + (walk - base) * LIFTS[j + 1] : walk;
        if (y1 <= y0) return;
        box(pieceMiddle, 0, y0, pieceLength, y1 - y0, COURT_T, dim(tone, 0.93 + 0.07 * ((k + j * 3) % 3)));
        if (j)
          for (const p of [-0.26, 0.26])
            for (const o of [-face, face]) box(pieceMiddle + p * step, o, y0 + 0.35, PUTLOG, PUTLOG, 0.04, SOOT);
      });
      box(pieceMiddle, 0, walk - 0.26, pieceLength, 0.26, COURT_T + 0.24, dim(col, 1.05)); // string course under wall-walk
      box(pieceMiddle, edge, walk, pieceLength, COURT_WALK - CRENEL_SILL, PARAPET_T, tone);
      box(pieceMiddle, edge, top - CRENEL_SILL, pieceLength, 0.08, PARAPET_T + 0.08, dim(col, 1.08));
      for (let q = 0; q < merlons; q++) {
        const sm = pieceStart + ((q + 0.5) * step) / merlons;
        box(sm, edge, top - CRENEL_SILL, MERLON, CRENEL_SILL - 0.1, PARAPET_T, tone);
        box(sm, edge, top - 0.1, MERLON + 0.1, 0.12, PARAPET_T + 0.1, dim(col, 1.08));
      }
      if (i + 1 < bays) {
        box(pieceStart + step, -face - 0.45, foot, 1.1, walk - 0.3 - foot, 0.9, dim(tone, 0.95));
        box(pieceStart + step, -face - 0.45, walk - 0.3, 1.25, 0.3, 1.05, dim(col, 1.04));
      }
    }
  }

  function courtGate(kit, a, b, top, foot, col) {
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const u = (a[0] + b[0]) / 2;
    const v = (a[1] + b[1]) / 2;
    const y = kit.Y(u, v);
    const walk = top - COURT_WALK;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const put = (gb, geo, cl, x, yy, out, sx, sy, sz, rz = 0, rx = 0) =>
      gb.add(geo, cl, transform(u + x * c + out * s, yy, -v - x * s + out * c, sx, sy, sz, ang, rx, rz));
    const edge = COURT_T / 2 - PARAPET_T / 2;
    const mid = COURT_GATE + PIER / 2;
    for (const side of [-1, 1]) {
      put(kit.stone, shapes.box, dim(col, 0.8), side * mid, foot, 0, PIER + 0.3, y + PLINTH - foot, COURT_T + 1.4);
      put(kit.stone, shapes.box, dim(col, 0.94), side * mid, y + PLINTH, 0, PIER, top + 0.5 - y - PLINTH, COURT_T + 1.1);
      put(kit.stone, shapes.box, dim(col, 1.08), side * mid, top + 0.5, 0, PIER + 0.2, 0.2, COURT_T + 1.3);
      put(
        kit.wood,
        shapes.box,
        color(0x4a3626),
        side * (COURT_GATE - 0.2),
        y,
        -COURT_T / 2 - COURT_GATE * 0.46,
        0.2,
        4.9,
        COURT_GATE * 0.92,
      );
    }
    archOpening(
      kit.stone,
      kit.stone,
      put,
      dim(col, 0.92),
      dim(col, 1.1),
      0,
      y + 3.1,
      COURT_GATE - 0.25,
      0,
      COURT_T,
      0,
      COURT_GATE + 0.02,
      walk,
    );
    put(kit.stone, shapes.box, dim(col, 1.05), 0, walk - 0.26, 0, 2 * COURT_GATE, 0.26, COURT_T + 0.24);
    put(kit.stone, shapes.box, col, 0, walk, edge, 2 * COURT_GATE, top - walk, PARAPET_T);
    put(kit.stone, shapes.box, dim(col, 1.08), 0, top, edge, 2 * COURT_GATE + 0.1, 0.12, PARAPET_T + 0.1);
  }

  // A walled court about (u, v), w along u and d along v, its walls h over the ground at its middle and their feet `deep` under it,
  // a tower at each corner and a gate in the middle of one side: `gateSide` 0 the side toward -v, 1 toward +u, 2 toward +v, 3 toward -u.
  function courtWall(kit, u, v, w, d, height, col, deep = 3, gateSide = 0) {
    const hw = w / 2;
    const hd = d / 2;
    const top = kit.Y(u, v) + height;
    const foot = kit.Y(u, v) - deep;
    const corner = 2.4; // wall runs terminate inside corner tower footprints
    [
      [-hw, -hd, hw, -hd],
      [hw, -hd, hw, hd],
      [hw, hd, -hw, hd],
      [-hw, hd, -hw, -hd],
    ].forEach(([u0, v0, u1, v1], side) => {
      const gate = side === gateSide;
      const start = [u + u0, v + v0];
      const end = [u + u1, v + v1];
      const len = Math.hypot(u1 - u0, v1 - v0);
      const ang = Math.atan2(v1 - v0, u1 - u0);
      const along = t => [start[0] + ((end[0] - start[0]) * t) / len, start[1] + ((end[1] - start[1]) * t) / len];
      const parts = gate
        ? [
            [corner, len / 2 - COURT_GATE - PIER],
            [len / 2 + COURT_GATE + PIER, len - corner],
          ]
        : [[corner, len - corner]];
      for (const [s0, s1] of parts) {
        courtRun(kit, start, end, top, foot, col, s0, s1, side);
        wallSolid(kit, ...along((s0 + s1) / 2), (s1 - s0) / 2 + 0.7, COURT_T / 2, ang);
      }
      if (gate) {
        courtGate(kit, start, end, top, foot, col);
        const [gu, gv] = along(len / 2);
        const reach = COURT_GATE + COURT_LIT.side;
        const pier = COURT_GATE + PIER / 2;
        const y = kit.Y(gu, gv) + COURT_LIT.lamp;
        // along the gated side (du, dv) and out of the court (ou, ov): the lamps on the gate's face, the fires before it
        const du = (u1 - u0) / len,
          dv = (v1 - v0) / len,
          [ou, ov] = [dv, -du],
          out = (sd, w, o, t = 0) => [gu + du * sd * w + ou * t + ou * o, gv + dv * sd * w + ov * t + ov * o];
        kit.doors.push({
          lamps: [-1, 1].map(sd => [...out(sd, pier, 0.55, COURT_T / 2), y, 0, 0]),
          fires: [-1, 1].map(sd => out(sd, reach, COURT_LIT.out)),
        });
        for (const sd of [-1, 1]) wallSolid(kit, ...along(len / 2 + sd * (COURT_GATE + PIER / 2)), PIER / 2, COURT_T / 2 + 0.55, ang);
      }
      tower(kit, ...start, col, height + 3, 5.5, deep);
    });
  }

  function quayGate(kit, u, v, y) {
    const col = color(kit.p.wall);
    const radius = GATE / 2 - 0.3;
    const half = GATE / 2 + 0.2;
    const top = WALL_H + 1.2 - GATE_SPRING;
    const spring = y + GATE_SPRING;
    // Extruded solid barrel from arch soffit up to the coping behind the dressed arch ring
    const wall = new THREE.Shape();
    wall.moveTo(-half, 0);
    wall.lineTo(-radius, 0);
    wall.absarc(0, 0, radius, Math.PI, 0, true);
    wall.lineTo(half, 0);
    wall.lineTo(half, top);
    wall.lineTo(-half, top);
    wall.closePath();
    const barrel = new THREE.ExtrudeGeometry(wall, { depth: WALL_T, bevelEnabled: false, curveSegments: 12 });
    kit.stone.add(barrel, dim(col, 0.94), transform(u, spring, -v - WALL_T / 2));
    archRing(kit.stone, facePut(0, 0, 0, u, -v), dim(col, 1.08), 0, spring, radius + 0.16, 0, 0.5, WALL_T + 0.3, 0, shapes.box, 15);
    doorLeaves(kit, u, v, y, [1, 0], 0, false);
    for (const side of [-1, 1]) {
      const pier = u + side * (GATE / 2 + 0.55);
      kit.grey.box(pier, y - 0.4, -v, 2, WALL_H + 1.8, 4.2, col);
      kit.grey.box(pier, y + WALL_H + 1.4, -v, 2.4, 0.4, 4.6, dim(col, 1.08));
      kit.solid(pier, v, 1.05, 2.2);
      kit.solid(u + side * (GATE / 2 - 0.25), v - 1.9, 0.14, 1.8);
    }
    kit.doors.push({ lamps: [[u, v, spring + radius - GATE_LIT.down, GATE_LIT.down, 0]], fires: [] });
  }

  return { cityKit, cityWalls, courtWall, quayGate, curtain, gateHead, roundTower, tower, ownGateMouth, noteGate };
}
