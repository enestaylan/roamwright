/**
 * Terraced retaining-wall local frames and layout planning: computes wall-aligned frames along curved terrace contours,
 * fits straight wall stretches by least squares, places avenue gate landings with cart ramps and stairs, and fills open
 * stretches between gates with alternating stair flights while keeping clearance zones unobstructed. Worker-safe.
 *
 * ```js
 * const line = (tier, z) => Math.sin(z * 0.01) * 4; // where the wall of a terrace runs
 * const frame = createTerraceFrame({ tierBand: (tier, z) => [line(tier, z), line(tier, z) + 4] });
 * const { items } = planTerrace({ index: 0, frame, tierLine: line, centerZ: 0, inside: (x, z) => Math.abs(z) < 70, ground: x => (x > 2 ? 7 : 1), gatePlaces: [0], keep: [] });
 * ```
 *
 * @level place
 * @need where the gates, ramps and steps of a city built in terraces go
 * @module
 */

import { TRS as defaultTransform } from '../builder/primitives.js';

/** Default geometric proportions and accent colours for terraced retaining walls (lengths in metres). */
export const TERRACE_DEFAULTS = {
  landingHalf: 3.2, // half-length of a gate landing along the wall
  landingDepth: 3.6, // depth a landing projects forward from the wall face
  rampRise: 1 / 4.2, // cart ramp slope (rise per metre)
  stairRise: 0.17 / 0.3, // stair slope (17 cm riser over 30 cm tread)
  passageHalf: 2.2, // half-width of a gate passage
  iron: [0.03, 0.03, 0.032],
  shadow: [0.02, 0.018, 0.016],
};

const STAIR_HALF = 1.4; // half-length of a mid-wall stair landing against the wall face, metres
const STAIR_EVERY = 46; // target spacing between mid-wall stairs along open stretches, metres
const END_CLEAR = 5; // minimum clearance from wall ends for any landing, metres
const ITEM_GAP = 3; // minimum gap between adjacent landing flight envelopes, metres

// Ramp/stair combinations tried in preference order for each gate: ramp one way + stair the other, then fallbacks.
const GATE_SIDES = [
  [
    [1, 'ramp'],
    [-1, 'stair'],
  ],
  [
    [-1, 'ramp'],
    [1, 'stair'],
  ],
  [[1, 'ramp']],
  [[-1, 'ramp']],
  [
    [1, 'stair'],
    [-1, 'stair'],
  ],
  [[1, 'stair']],
  [[-1, 'stair']],
];

/**
 * Transforms a point `(lx, lz)` in a wall-aligned frame `F` (`lx` into the wall, `lz` along it) into world `[x, z]`.
 * @param {{ x: number, z: number, c: number, s: number }} frame - Wall frame returned by `frameAt` or `straightFace`.
 * @param {number} lx - Local distance into the wall face in metres (negative is forward of the face).
 * @param {number} lz - Local distance along the wall in metres.
 * @returns {[number, number]} World `[x, z]` coordinates in metres.
 */
export function wallAt(frame, lx, lz) {
  return [frame.x + lx * frame.c + lz * frame.s, frame.z - lx * frame.s + frame.c * lz];
}

/**
 * Creates wall-aligned frame helpers bound to a terrace band sampler, collider hook, and walkable deck list.
 * @param {object} options - Terrace contour and world bindings.
 * @param {(tierIndex: number, z: number) => [number, number]} options.tierBand - Returns `[faceX, backX]` at `z` in metres.
 * @param {(space: object, x: number, z: number, hx: number, hz: number, ry: number) => void} [options.addBox] - Box collider hook.
 * @param {object[]} [options.decks] - Array receiving walkable deck descriptors `{ x, z, hx, hz, c, s, y, k }`.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @returns {{
 *   faceX: (i: number, z: number) => number,
 *   backX: (i: number, z: number) => number,
 *   topY: (groundAt: (x: number, z: number) => number, i: number, z: number) => number,
 *   frameAt: (i: number, z: number) => object,
 *   straightFace: (i: number, zA: number, zB: number, zc: number) => object | null,
 *   wallAt: typeof wallAt,
 *   wallBox: Function,
 *   wallAdd: Function,
 *   wallCollider: Function,
 *   wallDeck: Function,
 * }}
 */
export function createTerraceFrame({ tierBand, addBox = () => {}, decks = [], transform = defaultTransform }) {
  const faceX = (i, z) => tierBand(i, z)[0];
  const backX = (i, z) => tierBand(i, z)[1];
  const topY = (groundAt, i, z) => groundAt(backX(i, z) + 0.6, z) + 0.05;

  function frameAt(i, z) {
    const d = (faceX(i, z + 1) - faceX(i, z - 1)) / 2;
    const ry = Math.atan(d);
    return { x: faceX(i, z), z, d, ry, c: Math.cos(ry), s: Math.sin(ry) };
  }

  // Fits a straight line to wall face `i` from `zA` to `zB` anchored at `zc`, returning null if curvature exceeds 0.5 m.
  function straightFace(i, fromZ, toZ, middleZ) {
    let n = 0;
    let sz = 0;
    let sx = 0;
    let szz = 0;
    let szx = 0;
    for (let z = fromZ; z <= toZ + 0.01; z += 1) {
      const u = z - middleZ;
      const x = faceX(i, z);
      n++;
      sz += u;
      sx += x;
      szz += u * u;
      szx += u * x;
    }
    const d = (n * szx - sz * sx) / Math.max(1e-6, n * szz - sz * sz);
    const x0 = (sx - d * sz) / n;
    for (let z = fromZ; z <= toZ + 0.01; z += 1) if (Math.abs(faceX(i, z) - x0 - d * (z - middleZ)) > 0.5) return null;
    const ry = Math.atan(d);
    return { x: x0, z: middleZ, d, ry, c: Math.cos(ry), s: Math.sin(ry) };
  }

  function wallBox(kit, F, lx, y, lz, sx, sy, sz, col, rx = 0) {
    const [x, z] = wallAt(F, lx, lz);
    kit.box(x, y, z, sx, sy, sz, col, F.ry, rx);
  }

  function wallAdd(kit, geo, F, lx, y, lz, sx, sy, sz, col, rx = 0, rz = 0) {
    const [x, z] = wallAt(F, lx, lz);
    kit.add(geo, col, transform(x, y, z, sx, sy, sz, F.ry, rx, rz));
  }

  function wallCollider(sp, F, lx, lz, hx, hz) {
    const [x, z] = wallAt(F, lx, lz);
    addBox(sp, x, z, hx, hz, F.ry);
  }

  function wallDeck(F, lx, lz, hx, hz, y, k) {
    const [x, z] = wallAt(F, lx, lz);
    decks.push({ x, z, hx, hz, c: F.c, s: F.s, y, k });
  }

  return { faceX, backX, topY, frameAt, straightFace, wallAt, wallBox, wallAdd, wallCollider, wallDeck };
}

/**
 * Plans one terraced retaining wall: scans its extent inside a city boundary, places gate landings with cart ramps and
 * stairs at requested Z positions, and fills remaining straight stretches with alternating stair flights.
 * @param {object} options - Wall index, frame helpers, boundary and gate specifications.
 * @param {number} options.index - Terrace tier index passed to `tierLine` and `frame`.
 * @param {object} options.frame - Frame helper bundle from `createTerraceFrame`.
 * @param {(tierIndex: number, z: number) => number} options.tierLine - Terrace centreline X at `z` in metres.
 * @param {number} options.centerZ - Starting Z coordinate inside the boundary in metres.
 * @param {(x: number, z: number) => boolean} options.inside - Returns true while `(x, z)` lies within the walled extent.
 * @param {(x: number, z: number) => number} options.ground - Ground height sampler `(x, z) => y` in metres.
 * @param {number[]} options.gatePlaces - Requested gate Z positions along the wall in metres.
 * @param {Array<{ x: number, y: number, z: number }>} [options.keep=[]] - Clearance points flights must not obstruct.
 * @param {number} [options.landingDepth=3.6] - Depth a landing projects from the face in metres.
 * @param {number} [options.landingHalf=3.2] - Half-length of a gate landing in metres.
 * @param {number} [options.rampRise] - Cart ramp slope (rise per metre).
 * @param {number} [options.stairRise] - Stair slope (rise per metre).
 * @returns {{ i: number, z0: number, z1: number, items: Array<object> }} Planned tier bounds and landing descriptors.
 */
export function planTerrace({
  index,
  frame,
  tierLine,
  centerZ,
  inside,
  ground,
  gatePlaces,
  keep = [],
  landingDepth = TERRACE_DEFAULTS.landingDepth,
  landingHalf = TERRACE_DEFAULTS.landingHalf,
  rampRise = TERRACE_DEFAULTS.rampRise,
  stairRise = TERRACE_DEFAULTS.stairRise,
}) {
  const { frameAt, straightFace, topY } = frame;

  function flightLength(F, yT, dir, slope, from) {
    for (let s = 0; s < 80; s += 0.25) {
      const z = F.z + dir * (from + s);
      if (yT - slope * s <= ground(F.x + F.d * (z - F.z) - landingDepth / 2, z) + 0.02) return s;
    }
    return 80;
  }

  function fits(tier, frame, fromZ, toZ, zc, half, sides, yT) {
    if (fromZ < tier.z0 + END_CLEAR || toZ > tier.z1 - END_CLEAR || tier.items.some(q => fromZ < q.zB + ITEM_GAP && toZ > q.zA - ITEM_GAP))
      return false;
    const surfAt = z => {
      const s = Math.abs(z - zc) - half;
      if (s <= 0) return yT;
      const sd = sides.find(q => Math.sign(z - zc) === q.dir);
      return sd ? yT - (sd.type === 'ramp' ? rampRise : stairRise) * s : -1e9;
    };
    return !keep.some(
      p =>
        p.z > fromZ - 1 &&
        p.z < toZ + 1 &&
        p.y < surfAt(p.z) + 1.8 &&
        p.x > frame.x + frame.d * (p.z - frame.z) - landingDepth - 1.2 &&
        p.x < frame.x + frame.d * (p.z - frame.z) + 0.5,
    );
  }

  let z0 = centerZ;
  let z1 = centerZ;
  while (inside(tierLine(index, z0 - 0.5), z0 - 0.5)) z0 -= 0.5;
  while (inside(tierLine(index, z1 + 0.5), z1 + 0.5)) z1 += 0.5;
  const tier = { i: index, z0, z1, items: [] };

  for (const gateZ of gatePlaces) {
    const F0 = frameAt(index, gateZ);
    const wallTop = topY(ground, index, gateZ);
    for (const option of GATE_SIDES) {
      const sides = option.map(([dir, type]) => ({
        dir,
        type,
        len: flightLength(F0, wallTop, dir, type === 'ramp' ? rampRise : stairRise, landingHalf),
      }));
      let zA = gateZ - landingHalf;
      let zB = gateZ + landingHalf;
      for (const q of sides)
        if (q.dir < 0) zA -= q.len;
        else zB += q.len;
      const F = straightFace(index, zA, zB, gateZ);
      if (!F || !fits(tier, F, zA, zB, gateZ, landingHalf, sides, wallTop)) continue;
      tier.items.push({ kind: 'gate', zc: gateZ, half: landingHalf, zA, zB, F, yT: wallTop, sides });
      break;
    }
  }

  const gaps = [];
  let g0 = z0 + 6;
  for (const [a, b] of tier.items.map(q => [q.zA, q.zB]).sort((p, q) => p[0] - q[0])) {
    if (a - 4 > g0) gaps.push([g0, a - 4]);
    g0 = Math.max(g0, b + 4);
  }
  if (z1 - 6 > g0) gaps.push([g0, z1 - 6]);
  let flip = 1;
  for (const [ga, gz] of gaps) {
    for (let m = 0, n = Math.floor((gz - ga) / STAIR_EVERY + 0.3); m < n; m++) {
      const stairZ = ga + ((gz - ga) * (m + 0.5)) / n;
      for (const dir of [flip, -flip]) {
        const F0 = frameAt(index, stairZ);
        const yT = topY(ground, index, stairZ);
        const len = flightLength(F0, yT, dir, stairRise, STAIR_HALF);
        const zA = dir < 0 ? stairZ - STAIR_HALF - len : stairZ - STAIR_HALF;
        const zB = dir < 0 ? stairZ + STAIR_HALF : stairZ + STAIR_HALF + len;
        const sides = [{ dir, type: 'stair', len }];
        const F = straightFace(index, zA, zB, stairZ);
        if (len < 1 || !F || !fits(tier, F, zA, zB, stairZ, STAIR_HALF, sides, yT)) continue;
        tier.items.push({ kind: 'stair', zc: stairZ, half: STAIR_HALF, zA, zB, F, yT, sides });
        flip = -dir;
        break;
      }
    }
  }

  return tier;
}
