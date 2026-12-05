/**
 * Town pedestrian and twilight utility-crew planners: generates stallholders, well-goers,
 * porters, terraced-avenue errand walkers, and twilight valve/station crews from town street-life
 * records and layout predicates.
 * @module
 */

import { TAU } from '../math/scalar.js';
import { walkRound } from './crowd-routine.js';
import { WELL_STAND } from './crowd-poses.js';

const outAndBack = (pts, sp, rng) => walkRound(pts, sp, { rng, size: 0.9, spread: 0.16, retrace: true });

/**
 * Generates a town's everyday pedestrian crowd from its `life` layout (`stand`, `wells`, `routes`,
 * `spots`, `doors`) and street/terrace geometry callbacks.
 *
 * @param {object} config
 * @param {() => number} config.rng Deterministic RNG returning `[0, 1)`.
 * @param {{ stand?: object[], wells?: object[], routes?: object[], spots?: object[], doors?: object[] }} config.life Town street-life layout.
 * @param {{ x0: number, spanX: number, z0: number, spanZ: number }} config.bounds Span for sampling avenue and lane starts (metres).
 * @param {number[]} config.avenues Z coordinates of east-west avenues.
 * @param {(k: number, u: number, offset: number, top: boolean) => { x: number, z: number }} config.crossLane Cross-lane sampler for terrace index `k`.
 * @param {(x: number, z: number) => boolean} config.inTown Returns true inside the town perimeter.
 * @param {(x: number, z: number) => boolean} [config.onWall] Returns true when a point overlaps a terrace/retaining wall.
 * @param {(x: number, z: number) => number} [config.terraceAt] Returns terrace index so walkers stay on one level.
 * @param {number} [config.walkers=90] Target number of random errand walkers.
 * @param {number} [config.maxTries=900] Maximum placement attempts.
 * @returns {object[]} Plain crowd member descriptors ready for `addCrowd`.
 */
export function planTownsfolk({
  rng,
  life = {},
  bounds,
  avenues,
  crossLane,
  inTown = () => true,
  onWall = () => false,
  terraceAt = () => 0,
  walkers = 90,
  maxTries = 900,
}) {
  const cit = [],
    rf = (a, b) => a + rng() * (b - a),
    wells = life.wells || [],
    stand = life.stand || [],
    routes = life.routes || [],
    spots = life.spots || [],
    doors = life.doors || [];

  for (const p of stand) {
    const atWell =
      p.k === 'talk' &&
      wells.some(well => {
        const dx = well.x - p.x,
          dz = well.z - p.z;
        return Math.hypot(dx, dz) < 2.35 && dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw) > 1.58;
      });
    cit.push({
      ax: p.x,
      az: p.z,
      bx: p.x,
      bz: p.z,
      sp: 0,
      yaw: p.yaw,
      role: atWell ? 'well' : p.k,
      ph: p.phase ?? rng() * 100,
      s: 0.9 + rng() * 0.16,
    });
  }
  for (const r of routes) cit.push({ ...outAndBack(r.pts, r.sp, rng), role: r.carry ? 'carry' : 'walk' });

  const fits = (p, t0) => inTown(p.x, p.z) && !onWall(p.x, p.z) && terraceAt(p.x, p.z) === t0;
  const laneCount = avenues.length;
  for (let tries = 0, n = 0; n < walkers && tries < maxTries && laneCount > 0; tries++) {
    const alongX = rng() < 0.62,
      dir = rng() < 0.5 ? -1 : 1,
      k = (rng() * laneCount) | 0,
      lat = alongX ? 1.5 : 1.2,
      top = rng() < 0.5,
      pts = [];
    let u = alongX ? bounds.x0 + rng() * bounds.spanX : bounds.z0 + rng() * bounds.spanZ,
      t0 = -1;
    const sample = (uu, o) => (alongX ? { x: uu, z: avenues[k] + o } : crossLane(k, uu, o, top));
    for (let i = 0, m = 3 + ((rng() * 3) | 0); i < m; i++, u += dir * rf(14, 34)) {
      const p = sample(u, rf(-lat, lat));
      if (t0 < 0) t0 = terraceAt(p.x, p.z);
      if (!fits(p, t0)) break;
      let best = null,
        bd = 9;
      for (const q of spots) {
        const d = Math.hypot(q.x - p.x, q.z - p.z);
        if (d < bd && terraceAt(q.x, q.z) === t0) {
          bd = d;
          best = q;
        }
      }
      const r = rng();
      if (best && r < 0.4) pts.push({ x: best.x + rf(-0.4, 0.4), z: best.z + rf(-0.4, 0.4), w: rf(4, 11), yaw: best.yaw, role: 'buy' });
      else if (r < 0.58) pts.push({ ...p, w: rf(1, 3.5), yaw: rng() * TAU });
      else pts.push(p);
    }
    if (pts.length < 2) continue;
    const e = pts[pts.length - 1];
    let door = null,
      dd = 12;
    for (const q of doors) {
      const d = Math.hypot(q.x - e.x, q.z - e.z);
      if (d < dd && terraceAt(q.x, q.z) === t0) {
        dd = d;
        door = q;
      }
    }
    if (door && rng() < 0.45) pts.push({ x: door.x, z: door.z, w: rf(8, 25), hide: 1 });
    cit.push(outAndBack(pts, 1.0 + rng() * 0.6, rng));
    n++;
  }
  for (const g of cit) g.home = (g.role === 'talk' ? 0.25 : 0) + rng();
  return cit;
}

/**
 * Generates twilight utility crews (one operator turning a crank/wheel plus 1–2 watchers)
 * stationed at a fraction of `stations` (`{ x, z, ry }`).
 *
 * @param {object} config
 * @param {() => number} config.rng Deterministic RNG returning `[0, 1)`.
 * @param {Array<{ x: number, z: number, ry: number }>} [config.stations=[]] Station placements.
 * @param {{ u: number, front: number }} [config.wheelOffset] Local offset of the hand-wheel in each station frame (metres).
 * @param {number} [config.standDistance=WELL_STAND] Operator stand-off distance from wheel (metres).
 * @param {number} [config.crewedShare=0.55] Share of stations staffed.
 * @returns {object[]} Plain crowd member descriptors (`twilight: true`) ready for `addCrowd`.
 */
export function planCrewAtStations({
  rng,
  stations = [],
  wheelOffset = { u: 0.55, front: 0.26 },
  standDistance = WELL_STAND,
  crewedShare = 0.55,
}) {
  const crew = [];
  for (const v of stations) {
    if (rng() > crewedShare) continue;
    const c = Math.cos(v.ry),
      s = Math.sin(v.ry),
      at = (u, front) => [v.x + u * c + front * s, v.z - u * s + front * c],
      [wx, wz] = at(wheelOffset.u, wheelOffset.front),
      one = ([x, z], role) =>
        crew.push({
          ax: x,
          az: z,
          bx: x,
          bz: z,
          sp: 0,
          yaw: Math.atan2(wx - x, wz - z),
          role,
          ph: rng() * 100,
          s: 0.9 + rng() * 0.16,
          twilight: true,
        });
    one(at(wheelOffset.u, wheelOffset.front + standDistance), 'crank');
    for (let k = 0, n = 1 + ((rng() * 2) | 0); k < n; k++)
      one(at(wheelOffset.u + (k ? -1 : 1) * (0.9 + rng() * 0.3), 1.5 + rng() * 0.5), 'watch');
  }
  return crew;
}
