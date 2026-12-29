/**
 * Blown sand over a laid-out town: a sheet of sand laid into the town ground atlas across the streets' whole width, deeper
 * where it banks against walls, and the drifts heaped at wall feet and doorsteps as placements for one shared unit shape.
 *
 * The atlas from `paintTown` keeps R + G = 255 everywhere inside the walls (paving and beaten earth share each texel).
 * `sandStreets` lowers both together by the sand's depth s, so the shortfall `1 - R - G` reads back as s in a ground shader
 * and a town without sand reads 0 and draws as before. No new texture, channel or program is needed.
 *
 * ```js
 * const districts = [{ id: 'home', u0: -64, u1: 64, v0: 6, v1: 114, lanes: 8, alleys: 6, lane: 4 }];
 * const plan = layTown({ half: 70, depth: 120, inland: true, town: { margin: 6, kept: [], squares: [], streets: [{ id: 'high', w: 8, pts: [[0, 6], [0, 114]] }], districts } }, mulberry32(4));
 * const { data } = paintTown(plan, null, []); // the town's ground as an image
 * sandStreets(plan, data);
 * ```
 *
 * @level place
 * @need sand blown into the streets of a town and against its walls
 * @module
 */

import * as THREE from 'three';
import { FREE, HOUSE, KEPT, LANE, SQUARE, STREET } from './town-plan.js';

const DIAGONAL = Math.SQRT2;

/**
 * Lays sand into a town ground atlas in place: every street, lane and square cell at `sheet` depth across its whole width,
 * open yards at `open`, reserved ground at `kept`, rising toward `wallDepth` within `wallReach` metres of a house or wall.
 * Depth s in [0, 1] scales the texel's paving (R) and beaten earth (G) by `1 - s`, so `1 - R - G` is the sand's depth.
 * Walls are house cells and reserved cells, except a paved reserved area's own cells (an open court, not a wall). Wall
 * texels take the mean of their sanded neighbours so filtering does not dip at a wall foot. Call it after the atlas's
 * paving mask is packed: the mask keeps what lies under the sand. All depths zero leaves the atlas unchanged.
 * @param {object} plan - Town plan from `layTown`.
 * @param {Uint8Array} data - RGBA atlas from `paintTown` (`plan.nu` by `plan.nv` texels), changed in place.
 * @param {object} [options] - Depths, each 0 (bare) to 1 (paving and earth fully hidden).
 * @param {number} [options.sheet=0.85] - Depth over street, lane and square cells.
 * @param {number} [options.open=0.55] - Depth over open (free) ground inside the walls.
 * @param {number} [options.kept=0] - Depth over reserved ground that is not a wall (a paved court).
 * @param {number} [options.wallDepth=1] - Depth reached against a wall.
 * @param {number} [options.wallReach=4] - How far from a wall face, in metres, the bank rises.
 * @returns {number} How many texels now carry sand.
 */
export function sandStreets(plan, data, { sheet = 0.85, open = 0.55, kept = 0, wallDepth = 1, wallReach = 4 } = {}) {
  const { nu: columns, nv: rows, cells, p } = plan;
  const n = columns * rows;
  const courts = new Uint8Array(n);
  for (const k of plan.kept) {
    if (!k.paved) continue;
    for (let v = Math.max(0, Math.floor(k.v - k.d / 2)); v < Math.min(rows, k.v + k.d / 2); v++) {
      for (let u = Math.max(0, Math.floor(k.u - k.w / 2 + p.half)); u < Math.min(columns, k.u + k.w / 2 + p.half); u++)
        courts[v * columns + u] = 1;
    }
  }
  const wall = new Uint8Array(n);
  const base = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const c = cells[i];
    if (c === HOUSE || (c === KEPT && !courts[i])) wall[i] = 1;
    else base[i] = c === STREET || c === LANE || c === SQUARE ? sheet : c === FREE ? open : kept;
  }
  const dist = wallDistance(wall, columns, rows, wallReach + 1);
  const depth = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (wall[i] || base[i] <= 0) continue;
    const near = Math.max(0, 1 - (dist[i] - 0.5) / wallReach);
    depth[i] = Math.min(1, base[i] + Math.max(0, wallDepth - base[i]) * near * near);
  }
  // a 3x3 mean over the open cells only, then each wall texel the mean of the sand beside it
  const soft = new Float32Array(n);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const k = j * columns + i;
      if (!wall[k] && depth[k] <= 0) continue;
      let sum = 0;
      let count = 0;
      for (let b = -1; b <= 1; b++) {
        for (let a = -1; a <= 1; a++) {
          const x = i + a;
          const y = j + b;
          if (x < 0 || y < 0 || x >= columns || y >= rows) continue;
          const q = y * columns + x;
          if (wall[q] || (!wall[k] && depth[q] <= 0)) continue;
          sum += depth[q];
          count++;
        }
      }
      soft[k] = count ? sum / count : 0;
    }
  }
  let covered = 0;
  for (let i = 0; i < n; i++) {
    const s = soft[i];
    if (s <= 0) continue;
    data[i * 4] = Math.round(data[i * 4] * (1 - s));
    data[i * 4 + 1] = Math.round(data[i * 4 + 1] * (1 - s));
    covered++;
  }
  return covered;
}

// Two-pass chamfer distance in metres from each cell centre to the nearest wall cell centre, capped at `cap`.
function wallDistance(wall, columns, rows, cap) {
  const distances = new Float32Array(columns * rows);
  for (let i = 0; i < distances.length; i++) distances[i] = wall[i] ? 0 : cap;
  const relax = (k, i, j, a, b, w) => {
    const x = i + a;
    const y = j + b;
    if (x < 0 || y < 0 || x >= columns || y >= rows) return;
    const via = distances[y * columns + x] + w;
    if (via < distances[k]) distances[k] = via;
  };
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      const k = j * columns + i;
      relax(k, i, j, -1, 0, 1);
      relax(k, i, j, 0, -1, 1);
      relax(k, i, j, -1, -1, DIAGONAL);
      relax(k, i, j, 1, -1, DIAGONAL);
    }
  }
  for (let j = rows - 1; j >= 0; j--) {
    for (let i = columns - 1; i >= 0; i--) {
      const k = j * columns + i;
      relax(k, i, j, 1, 0, 1);
      relax(k, i, j, 0, 1, 1);
      relax(k, i, j, 1, 1, DIAGONAL);
      relax(k, i, j, -1, 1, DIAGONAL);
    }
  }
  return distances;
}

/**
 * Finds where sand drifts bank against the given footprints: along each side that faces a sanded cell (street, lane or
 * square, and open ground when `open` is set), probed a little outside the wall every metre, runs of at least `minRun`
 * metres are broken into drifts with gaps between; the front side (facing `du, dv`) takes a lower, rounder heap at its
 * middle, the doorstep, with chance `doorstep`. Footprints are taken in order until `max` drifts are found.
 *
 * Each drift is a placement for `sandDriftShape()`: stand it at (`u`, `v`), turned so its local +Z runs along
 * (`nu`, `nv`), and scaled by (`length`, `height`, `reach`). In a frame where world x = u and z = -v that is
 * `yaw = Math.atan2(nu, -nv)`.
 * @param {object} plan - Town plan from `layTown`.
 * @param {Array<{ u: number, v: number, w: number, d: number, du: number, dv: number }>} footprints - Building
 *   rectangles: centre, frontage width `w` across the door axis, depth `d` along it, and the unit door direction.
 * @param {() => number} rng - Seeded random generator.
 * @param {object} [options] - Drift sizes and limits.
 * @param {boolean} [options.open=false] - Bank drifts against sides facing open ground too.
 * @param {number} [options.minRun=3] - Shortest run of sanded wall foot, in metres, that takes drifts.
 * @param {[number, number]} [options.length=[2.5, 7]] - Drift length range along the wall, metres.
 * @param {[number, number]} [options.gap=[0.5, 3]] - Gap range between drifts on one run, metres.
 * @param {[number, number]} [options.reach=[1.2, 2.4]] - How far a drift spreads from the wall, metres.
 * @param {[number, number]} [options.height=[0.3, 0.75]] - Drift height at the wall, metres.
 * @param {number} [options.doorstep=0.6] - Chance a sanded front side takes a doorstep heap.
 * @param {number} [options.max=400] - Most drifts returned.
 * @returns {Array<{ u: number, v: number, nu: number, nv: number, length: number, reach: number, height: number,
 *   doorstep: boolean }>} Drift placements in town-frame metres.
 */
export function streetDrifts(
  plan,
  footprints,
  rng,
  { open = false, minRun = 3, length = [2.5, 7], gap = [0.5, 3], reach = [1.2, 2.4], height = [0.3, 0.75], doorstep = 0.6, max = 400 } = {},
) {
  const drifts = [];
  const sanded = (u, v) => {
    const c = plan.at(u, v);
    return c === STREET || c === LANE || c === SQUARE || (open && c === FREE);
  };
  const range = ([lo, hi]) => lo + rng() * (hi - lo);
  for (const footprint of footprints) {
    const au = -footprint.dv;
    const av = footprint.du;
    // front, back, then the two flanks: the wall face's centre offset, its run axis, half-run and outward normal
    const sides = [
      [footprint.d / 2, footprint.du, footprint.dv, au, av, footprint.w / 2],
      [footprint.d / 2, -footprint.du, -footprint.dv, au, av, footprint.w / 2],
      [footprint.w / 2, au, av, footprint.du, footprint.dv, footprint.d / 2],
      [footprint.w / 2, -au, -av, footprint.du, footprint.dv, footprint.d / 2],
    ];
    for (let side = 0; side < 4; side++) {
      const [off, outU, outV, runU, runV, half] = sides[side]; // outU, outV: the outward normal
      const fu = footprint.u + outU * off;
      const fv = footprint.v + outV * off;
      const probe = t => sanded(fu + runU * t + outU * 0.8, fv + runV * t + outV * 0.8);
      const place = (t, len, out, up, heap) => {
        if (drifts.length >= max) return;
        drifts.push({
          u: fu + runU * t - outU * 0.1,
          v: fv + runV * t - outV * 0.1,
          nu: outU,
          nv: outV,
          length: len,
          reach: out,
          height: up,
          doorstep: heap,
        });
      };
      let door = null;
      if (side === 0 && probe(0) && rng() < doorstep) {
        door = 1.2;
        place(0, 1.6 + rng() * 0.8, 1 + rng() * 0.6, 0.2 + rng() * 0.15, true);
      }
      const driftRun = (t0, t1) => {
        if (t1 - t0 < minRun) return;
        let t = t0 + rng() * gap[0];
        while (t1 - t >= length[0] * 0.6 && drifts.length < max) {
          const len = Math.min(t1 - t, range(length));
          place(t + len / 2, len, range(reach), range(height), false);
          t += len + range(gap);
        }
      };
      let from = null;
      for (let t = -half + 0.5; t <= half + 0.5; t += 1) {
        const ok = t <= half - 0.5 && probe(t) && !(door && Math.abs(t) < door);
        if (ok && from === null) from = t - 0.5;
        if (ok || from === null) continue;
        driftRun(from, t - 0.5);
        from = null;
      }
    }
    if (drifts.length >= max) break;
  }
  return drifts;
}

let driftShape = null;

/**
 * The shared unit sand drift: 20 vertices, its length along local X from -0.5 to 0.5, its back against the wall at z = 0
 * and its toe out at z = 1, standing 1 high at the wall and falling in a concave slope to just under the ground at the
 * toe; its ends taper to nothing. White vertex colours, so it draws in its instance or builder colour. Built once and
 * shared: never dispose it.
 * @returns {THREE.BufferGeometry} The cached unit drift.
 */
export function sandDriftShape() {
  if (driftShape) return driftShape;
  const acrossStops = [-0.5, -0.28, 0, 0.28, 0.5];
  const outStops = [0, 0.22, 0.5, 1];
  const position = [];
  for (const z of outStops) {
    for (const x of acrossStops) {
      const end = 1 - (x / 0.5) ** 2; // 1 in the middle, 0 at either end
      const rise = (1 - z) ** 1.5;
      const y = end > 0 ? rise * (0.25 + 0.75 * end) - 0.04 * z : -0.04;
      position.push(x * (1 - 0.15 * z), y, z * (0.55 + 0.45 * end));
    }
  }
  const index = [];
  for (let j = 0; j < outStops.length - 1; j++) {
    for (let i = 0; i < acrossStops.length - 1; i++) {
      const a = j * acrossStops.length + i;
      const b = a + acrossStops.length;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(position.length).fill(1), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  driftShape = geometry;
  return geometry;
}
