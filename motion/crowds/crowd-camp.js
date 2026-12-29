/**
 * Camp walk-grid setup and soldier/camp-dweller routine planner: builds a walk grid around
 * tents, cookfires, and colliders, partitions a camp between main and detached divisions,
 * and compiles standing, sitting, fire-tending, and path-found walking routines.
 *
 * ```js
 * const camp = { x: 0, z: 0, r: 40, tents: [], fires: [{ x: 0, z: 0 }], seats: [] };
 * const grid = sharedFields(createCampGrid(camp));
 * const parts = shareCamp(camp, { fires: [], lines: [4, 25, -20, 20], walkers: 3, idle: 1 }, [], { hostWalkers: 6 });
 * const folk = planCampWalkers(camp, grid, mulberry32(4), parts.host); // for a page's `addCrowd`
 * ```
 *
 * @level place
 * @need soldiers in a camp who sit at the fires and walk between the tents
 * @module
 */

import { lerp } from '../../math/numbers/scalar.js';
import { createWalkGrid } from '../solids/walk-grid.js';
import { gatherCompanions } from './crowd-companions.js';
import { seedAt } from './crowd-gather.js';
import { walkRound } from './crowd-routine.js';

const FIRE_PLACES = 10, // places round a fire,
  FIRE_STEP = 0.628, // radians from one to the next, a tenth of the round,
  FIRE_RING = 2.05; // and metres from it

/** Default walk-grid cell size (metres). */
export const CAMP_GRID_CELL_SIZE = 0.5;
/** Default number of walk-grid cells per side. */
export const CAMP_GRID_CELLS = 248;
/** Default half-extent (metres) of a camp walk grid from camp centre. */
export const CAMP_REACH = (CAMP_GRID_CELLS * CAMP_GRID_CELL_SIZE) / 2;

const DEFAULT_TENT_ROOM = 0.22;
const DEFAULT_FIRE_ROOM = 1.45;
const DEFAULT_HOST_WALKERS = 26;
const CAST_ROOM = 0.9;
const IDLE_OUT = 0.7;
const IDLE_SIDE = 0.55;
const TEND_IN = 0.35;
const MATES = { sizes: [0.6, 0.4], children: [0, 0], reach: 70 }; // how many of a camp's walkers go in twos (crowd-companions.js)

/**
 * Creates a `walk-grid` over an encampment with tents, cookfires, camp perimeter, and optional
 * spatial colliders blocked off.
 *
 * @param {{ x: number, z: number, r: number, tents: object[], fires: object[] }} camp Camp layout.
 * @param {((grid: object, x: number, z: number, radius: number) => boolean)|null} [collideIn=null] Space collider predicate.
 * @param {object|null} [colliders=null] Collider grid passed to `collideIn`.
 * @param {object} [options]
 * @param {number} [options.cells=CAMP_GRID_CELLS] Grid cells per side.
 * @param {number} [options.cellSize=CAMP_GRID_CELL_SIZE] Cell width in metres.
 * @param {number} [options.tentRoom=0.22] Clearance around tents in metres.
 * @param {number} [options.fireRoom=1.45] Clearance radius around cookfires in metres.
 * @param {number} [options.bodyRadius=0.3] Walker body radius against colliders in metres.
 */
export function createCampGrid(
  camp,
  collideIn = null,
  colliders = null,
  {
    cells = CAMP_GRID_CELLS,
    cellSize = CAMP_GRID_CELL_SIZE,
    tentRoom = DEFAULT_TENT_ROOM,
    fireRoom = DEFAULT_FIRE_ROOM,
    bodyRadius = 0.3,
  } = {},
) {
  return createWalkGrid({
    x: camp.x,
    z: camp.z,
    cells,
    cellSize,
    rectangles: camp.tents.map(t => ({ x: t.x, z: t.z, turn: t.ry, halfWide: t.hw + tentRoom, halfLong: t.hl + tentRoom })),
    discs: camp.fires.map(f => ({ x: f.x, z: f.z, radius: fireRoom })),
    blocked: (x, z) => Math.hypot(x - camp.x, z - camp.z) > camp.r + 3 || (!!collideIn && collideIn(colliders, x, z, bodyRadius)),
  });
}

/**
 * Wraps a walk grid so BFS distance fields for identical target-cell sets are computed once and reused.
 *
 * @param {ReturnType<typeof createWalkGrid>} grid Walk grid.
 * @returns {object} The grid, with its `field` keeping what it has worked out.
 */
export function sharedFields(grid) {
  const kept = new Map(),
    field = cells => {
      const key = cells.join();
      if (!kept.has(key)) kept.set(key, grid.field(cells));
      return kept.get(key);
    };
  return { ...grid, field };
}

/**
 * Splits a camp's fires, seats, and tents between a main host and a detached division whose
 * fires and tent bounds are specified in `division`.
 *
 * @param {{ x: number, z: number, fires: object[], seats: object[], tents: object[] }} camp Camp layout.
 * @param {{ fires: number[], lines: [number, number, number, number], walkers: number, idle: number }} division Detached unit spec.
 * @param {Array<[number, number]>} [cast=[]] Reserved character positions `[x, z]` to keep clear of.
 * @param {object} [options]
 * @param {number} [options.hostWalkers=26] Number of walking routines for the main host.
 * @param {object[]} [options.stations=[]] Shared camp errand station definitions.
 * @returns {{ host: object, division: object }}
 */
export function shareCamp(camp, division, cast = [], { hostWalkers = DEFAULT_HOST_WALKERS, stations = [] } = {}) {
  const ours = i => division.fires.includes(i),
    [u0, u1, v0, v1] = division.lines,
    inLines = t => t.x - camp.x > u0 && t.x - camp.x < u1 && t.z - camp.z > v0 && t.z - camp.z < v1,
    fireOf = spot => {
      let best = 0;
      for (let i = 1; i < camp.fires.length; i++)
        if (
          Math.hypot(spot.x - camp.fires[i].x, spot.z - camp.fires[i].z) <
          Math.hypot(spot.x - camp.fires[best].x, spot.z - camp.fires[best].z)
        )
          best = i;
      return best;
    };
  const part = (mine, walkers, idle, tend) => ({
    fires: camp.fires.filter((_f, i) => ours(i) === mine),
    seats: camp.seats.filter(s => ours(fireOf(s)) === mine),
    tents: camp.tents.filter(t => inLines(t) === mine),
    walkers,
    idle,
    tend,
    cast,
    stations,
  });
  return { host: part(false, hostWalkers, 0, false), division: part(true, division.walkers, division.idle, true) };
}

/**
 * Plans standing, sitting, fire-tending, tent-door talking, idle resting, and path-found walking
 * routines for one part of an encampment.
 *
 * Each entry in `part.stations` is either:
 * - `{ along: [u0, u1, v, n, yaw], role, w: [minWait, maxWait] }` (a line of `n` spots at camp-local offsets)
 * - `{ points: Array<{ u: number, v: number, yaw: number, hide?: number }>, role, w: [minWait, maxWait] }`
 *
 * @param {{ x: number, z: number }} camp Camp centre coordinates.
 * @param {ReturnType<typeof createWalkGrid>} grid Walk grid (preferably wrapped with `sharedFields`).
 * @param {() => number} rng Deterministic RNG returning `[0, 1)`.
 * @param {object} part Camp partition (`fires`, `seats`, `tents`, `walkers`, `idle`, `tend`, `cast`, `stations`).
 * @returns {object[]} Plain crowd member descriptors ready for `addCrowd`.
 */
export function planCampWalkers(camp, grid, rng, part) {
  const between = (a, b) => a + rng() * (b - a);
  const { free, cellOf, cx, cz, field, down, pull, nearFree } = grid;
  const cast = part.cast || [];
  const clear = (x, z) => cast.every(([u, v]) => Math.hypot(x - u, z - v) > CAST_ROOM),
    open = (x, z) => {
      const q = cellOf(x, z);
      return q >= 0 && free[q] && clear(x, z);
    };

  const places = [];
  for (const fire of part.fires) {
    const spots = [];
    for (let a = 0; a < FIRE_PLACES; a++) {
      const x = fire.x + Math.cos(a * FIRE_STEP) * FIRE_RING,
        z = fire.z + Math.sin(a * FIRE_STEP) * FIRE_RING;
      if (open(x, z)) spots.push({ x, z, yaw: Math.atan2(fire.x - x, fire.z - z) });
    }
    places.push({ spots, role: 'well', w: [20, 70] });
  }
  for (const station of part.stations || []) {
    const spots = [];
    if (station.along) {
      const [u0, u1, v, n, yaw] = station.along;
      for (let i = 0; i < n; i++) {
        const x = camp.x + lerp(u0, u1, (i + 0.5) / n),
          z = camp.z + v,
          q = cellOf(x, z);
        if (q >= 0 && free[q]) spots.push({ x, z, yaw });
      }
    } else if (station.points) {
      for (const point of station.points) {
        const x = camp.x + point.u,
          z = camp.z + point.v,
          q = cellOf(x, z);
        if (q >= 0 && free[q]) spots.push(point.hide !== undefined ? { x, z, yaw: point.yaw, hide: point.hide } : { x, z, yaw: point.yaw });
      }
    }
    places.push({ spots, role: station.role, w: station.w });
  }

  const live = places.filter(p => p.spots.length);
  const doors = part.tents
    .filter(t => t.hw < 2)
    .map(t => {
      const x = t.x + Math.sin(t.ry) * (t.hl + 0.55),
        z = t.z + Math.cos(t.ry) * (t.hl + 0.55),
        q = nearFree(x, z);
      return q < 0 ? null : { q, x: cx(q), z: cz(q), yaw: t.ry + Math.PI };
    })
    .filter(Boolean);
  const sol = [],
    taken = new Set();
  const spotAt = (p, q) => {
    let best = p.spots[0],
      least = 1e9;
    for (const spot of p.spots) {
      if (taken.has(spot)) continue;
      const d = Math.hypot(spot.x - cx(q), spot.z - cz(q));
      if (d < least) {
        least = d;
        best = spot;
      }
    }
    return best;
  };

  for (const s of part.seats)
    if (rng() < 0.8 && clear(s.x, s.z))
      sol.push({ ax: s.x, az: s.z, bx: s.x, bz: s.z, sp: 0, yaw: s.yaw, role: 'sit', ph: rng() * 100, s: 0.95 + rng() * 0.1 });
  for (const p of live.slice(0, part.fires.length))
    for (const spot of p.spots)
      if (rng() < 0.3) {
        taken.add(spot);
        sol.push({
          ax: spot.x,
          az: spot.z,
          bx: spot.x,
          bz: spot.z,
          sp: 0,
          yaw: spot.yaw,
          role: 'well',
          ph: rng() * 100,
          s: 0.95 + rng() * 0.12,
        });
      }
  if (part.tend)
    for (const p of live.slice(0, part.fires.length)) {
      const spot = p.spots.find(spot => !taken.has(spot));
      if (!spot) continue;
      taken.add(spot);
      const x = spot.x + Math.sin(spot.yaw) * TEND_IN,
        z = spot.z + Math.cos(spot.yaw) * TEND_IN;
      sol.push({ ax: x, az: z, bx: x, bz: z, sp: 0, yaw: spot.yaw, role: 'kneel', ph: rng() * 100, s: 0.95 + rng() * 0.12 });
    }
  for (let i = 0; i < 4 && doors.length; i++) {
    const door = doors[(rng() * doors.length) | 0],
      sinYaw = Math.sin(door.yaw),
      cosYaw = Math.cos(door.yaw);
    for (const side of [-1, 1])
      sol.push({
        ax: door.x + cosYaw * side * 0.55 - sinYaw * 0.4,
        az: door.z - sinYaw * side * 0.55 - cosYaw * 0.4,
        bx: 0,
        bz: 0,
        sp: 0,
        yaw: door.yaw - (side * Math.PI) / 2,
        role: 'talk',
        ph: rng() * 100,
        s: 0.95 + rng() * 0.12,
      });
  }
  const busy = new Set();
  for (let i = 0; i < part.idle && doors.length; i++) {
    const door = doors[(rng() * doors.length) | 0],
      sinYaw = Math.sin(door.yaw),
      cosYaw = Math.cos(door.yaw),
      side = rng() < 0.5 ? -1 : 1,
      x = door.x - sinYaw * IDLE_OUT + cosYaw * side * IDLE_SIDE,
      z = door.z - cosYaw * IDLE_OUT - sinYaw * side * IDLE_SIDE;
    if (busy.has(door) || !open(x, z)) continue;
    busy.add(door);
    sol.push({
      ax: x,
      az: z,
      bx: x,
      bz: z,
      sp: 0,
      yaw: door.yaw + Math.PI + between(-0.5, 0.5),
      role: 'ground',
      ph: rng() * 100,
      s: 0.95 + rng() * 0.12,
    });
  }
  for (const s of sol) {
    s.bx = s.ax;
    s.bz = s.az;
  }
  for (const p of live) {
    p.cells = p.spots.filter(s => !taken.has(s)).map(s => cellOf(s.x, s.z));
    p.field = p.cells.length ? field(p.cells) : null;
  }
  const goes = live.filter(p => p.field);
  for (let n = 0, tries = 0; n < part.walkers && tries < 200 && doors.length && goes.length; tries++) {
    const door = doors[(rng() * doors.length) | 0];
    if (busy.has(door)) continue;
    const many = rng() < 0.4 ? 2 : 1,
      pts = [{ x: door.x, z: door.z, w: between(10, 45), hide: 1, yaw: door.yaw }];
    let cell = door.q,
      ok = true,
      prev = null;
    for (let s = 0; s < many; s++) {
      let goal = goes[(rng() * goes.length) | 0];
      if (rng() < 0.5 && goes[0].role === 'well') goal = goes[(rng() * Math.min(goes.length, part.fires.length)) | 0];
      if (goal === prev) continue;
      const path = down(cell, goal.field);
      if (!path) {
        ok = false;
        break;
      }
      const way = pull(path),
        end = path[path.length - 1],
        spot = spotAt(goal, end);
      for (let i = 1; i < way.length - 1; i++) pts.push(way[i]);
      pts.push({ x: spot.x, z: spot.z, yaw: spot.yaw, w: between(goal.w[0], goal.w[1]), role: goal.role, hide: spot.hide });
      cell = cellOf(spot.x, spot.z);
      prev = goal;
    }
    if (!ok || pts.length < 2) continue;
    const back = prev && down(door.q, prev.field);
    if (!back) continue;
    const way = pull(back).reverse();
    for (let i = 1; i < way.length - 1; i++) pts.push(way[i]);
    sol.push({ ...walkRound(pts, between(1.05, 1.45), { rng, size: 0.95, spread: 0.12 }), role: 'walk' });
    n++;
  }
  // some of them go to the fire, the wagons or the wounded with a mate
  gatherCompanions(sol, seedAt(camp.x, camp.z, sol.length), { takes: g => !!g.legs && !g.group, clearAt: open, shape: MATES });
  return sol;
}
