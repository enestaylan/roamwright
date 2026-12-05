/**
 * Winged stoop and quadruped leap kinematics used by {@link createMeleeExchanges}.
 * @module
 */

import { lerp, sstep } from '../math/scalar.js';
import { horseGap } from './melee-reach.js';

/** Normalized phase at which an aerial stoop makes contact with its target. */
export const STOOP_HIT = 0.5;

/**
 * Advances a winged attacker diving toward its target and pulling out after contact.
 * @param {object} exchange Active exchange record.
 * @param {number} u Normalized exchange phase in `[0, 1]`.
 * @param {string} wingedKind Actor kind string for winged fighters.
 * @param {(actor: object) => object} fightFx Returns the attacker's combat pose scratch record.
 */
export function stepWingedStoop(exchange, u, wingedKind, fightFx) {
  const a = exchange.a,
    d = exchange.d,
    ha = a.group.scale.y;
  if (u < STOOP_HIT) {
    const k = u / STOOP_HIT,
      dx = d.x - exchange.x0,
      dz = d.z - exchange.z0,
      l = Math.hypot(dx, dz) || 1,
      over = d.kind === wingedKind ? 3.2 * ha : d.height * 0.8 + 3.1 * ha;
    exchange.nx = dx / l;
    exchange.nz = dz / l;
    exchange.hx = d.x - exchange.nx * 3 * ha;
    exchange.hy = d.y + over;
    exchange.hz = d.z - exchange.nz * 3 * ha;
    a.x = lerp(exchange.x0, exchange.hx, k * k);
    a.fixY = lerp(exchange.y0, exchange.hy, k * k);
    a.z = lerp(exchange.z0, exchange.hz, k * k);
    a.yaw = Math.atan2(exchange.nx, exchange.nz);
  } else {
    const k = (u - STOOP_HIT) / (1 - STOOP_HIT),
      carry = Math.min(Math.hypot(exchange.hx - exchange.x0, exchange.hz - exchange.z0), 45 * ha) * k * (2 - k);
    a.x = exchange.hx + exchange.nx * carry;
    a.fixY = exchange.hy + 12 * ha * k * k;
    a.z = exchange.hz + exchange.nz * carry;
  }
  const fa = fightFx(a);
  fa.tuck = sstep(0, 0.1, u) * (1 - sstep(0.3, 0.44, u));
  fa.reach = sstep(0.3, 0.45, u) * (1 - sstep(0.56, 0.8, u));
}

/**
 * Advances a quadruped beast crouch, leap arc, bite, and worry pose during an exchange.
 * @param {object} exchange Active exchange record.
 * @param {object} fa Attacker combat pose record.
 * @param {number} rawU Normalized exchange phase in `[0, 1]`.
 * @param {number} dt Frame step in seconds.
 * @param {number} dist Current horizontal distance to target.
 * @param {number} nx Normalized horizontal X vector toward target.
 * @param {number} nz Normalized horizontal Z vector toward target.
 * @param {number} ha Attacker vertical scale.
 * @param {(x: number, z: number) => number} groundAt Ground height sampler.
 */
export function stepBeastLeap(exchange, fa, rawU, dt, dist, nx, nz, ha, groundAt) {
  const a = exchange.a,
    d = exchange.d,
    cr = sstep(0, 0.22, rawU) * (1 - sstep(0.22, 0.32, rawU)),
    lp = sstep(0.24, 0.6, rawU),
    reachB = Math.max(0.9 * ha, horseGap(a, d));
  if (rawU > 0.24 && rawU < 0.6 && dist > reachB) {
    const st = Math.min(dist - reachB, (dt * (dist - reachB)) / Math.max(0.02, (0.6 - rawU) * exchange.dur));
    a.x += nx * st;
    a.z += nz * st;
  }
  const arc = Math.sin(lp * Math.PI) * (0.5 + 0.35 * ha),
    gy = exchange.fy ?? groundAt(a.x, a.z);
  a.fixY = gy + arc - cr * 0.22 * ha;
  fa.lean =
    cr * 0.28 -
    Math.sin(lp * Math.PI) * 0.45 * (1 - lp) +
    (rawU > 0.6 ? Math.sin(exchange.t * 26) * 0.09 * (1 - sstep(0.75, 1, rawU)) : 0) +
    lp * (1 - sstep(0.6, 0.75, rawU)) * 0.5;
  fa.w = 1;
  fa.cr = cr;
  fa.reach = lp * (1 - sstep(0.6, 0.72, rawU));
  fa.jaw = sstep(0.3, 0.56, rawU) * (1 - sstep(0.6, 0.64, rawU));
  fa.worry = rawU > 0.6 ? 1 - sstep(0.82, 1, rawU) : 0;
}
