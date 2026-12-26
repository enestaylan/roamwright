/**
 * Winged stoop and quadruped leap kinematics used by {@link motion/fights/melee-exchange!createMeleeExchanges | createMeleeExchanges}.
 *
 * @level part
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';
import { bodiesGap, horseGap } from './melee-reach.js';

/** Normalized phase at which an aerial stoop makes contact with its target. */
export const STOOP_HIT = 0.5;

const LEAP_FROM = 0.24, // the phases between which a beast is in the air
  LEAP_TO = 0.6,
  GATHERS = 0.4, // the share of its leap over which it gathers speed
  LEAP_PACE = 18, // metres a second it goes at the most, taken over the whole leap
  LONGEST = 1.9; // seconds

/**
 * The seconds a beast's attack over `far` metres takes, so that its leap goes no faster than a great cat's.
 * @param {number} dur - Seconds asked for.
 * @param {number} far - Metres to its target.
 * @returns {number} Seconds.
 */
export function beastAttackSeconds(dur, far) {
  return Math.max(dur, 0.95, Math.min(LONGEST, far / (LEAP_PACE * (LEAP_TO - LEAP_FROM))));
}

// The share of the leap's way that is behind at share k of its time: it gathers speed, and lands at it.
function leapt(k) {
  const top = 1 / (1 - GATHERS / 2);
  return k < GATHERS ? (top * k * k) / (2 * GATHERS) : 1 - top * (1 - k);
}

/**
 * Advances a winged attacker diving toward its target and pulling out after contact.
 * @param {object} exchange Active exchange record.
 * @param {number} u Normalized exchange phase in `[0, 1]`.
 * @param {string} wingedKind Actor kind string for winged fighters.
 * @param {(actor: object) => object} fightFx Returns the attacker's combat pose scratch record.
 */
export function stepWingedStoop(exchange, u, wingedKind, fightFx) {
  const a = exchange.a,
    defender = exchange.d,
    scale = a.group.scale.y;
  if (u < STOOP_HIT) {
    const k = u / STOOP_HIT,
      dx = defender.x - exchange.x0,
      dz = defender.z - exchange.z0,
      l = Math.hypot(dx, dz) || 1,
      over = defender.kind === wingedKind ? 3.2 * scale : defender.height * 0.8 + 3.1 * scale;
    exchange.nx = dx / l;
    exchange.nz = dz / l;
    exchange.hx = defender.x - exchange.nx * 3 * scale;
    exchange.hy = defender.y + over;
    exchange.hz = defender.z - exchange.nz * 3 * scale;
    a.x = lerp(exchange.x0, exchange.hx, k * k);
    a.fixY = lerp(exchange.y0, exchange.hy, k * k);
    a.z = lerp(exchange.z0, exchange.hz, k * k);
    a.yaw = Math.atan2(exchange.nx, exchange.nz);
  } else {
    const k = (u - STOOP_HIT) / (1 - STOOP_HIT),
      carry = Math.min(Math.hypot(exchange.hx - exchange.x0, exchange.hz - exchange.z0), 45 * scale) * k * (2 - k);
    a.x = exchange.hx + exchange.nx * carry;
    a.fixY = exchange.hy + 12 * scale * k * k;
    a.z = exchange.hz + exchange.nz * carry;
  }
  const fa = fightFx(a);
  fa.tuck = sstep(0, 0.1, u) * (1 - sstep(0.3, 0.44, u));
  fa.reach = sstep(0.3, 0.45, u) * (1 - sstep(0.56, 0.8, u));
}

/**
 * Advances a quadruped beast crouch, leap arc, bite, and worry pose during an exchange.
 * @param {object} exchange Active exchange record.
 * @param {object} attack Attacker combat pose record.
 * @param {number} rawU Normalized exchange phase in `[0, 1]`.
 * @param {number} dt Frame step in seconds.
 * @param {{ dist: number, nx: number, nz: number }} way The horizontal distance to the target, metres, and the direction to it.
 * @param {(x: number, z: number) => number} groundAt Ground height sampler.
 */
export function stepBeastLeap(exchange, attack, rawU, dt, way, groundAt) {
  const { a, d } = exchange,
    { dist, nx, nz } = way,
    scale = a.group.scale.y,
    crouch = sstep(0, 0.22, rawU) * (1 - sstep(0.22, 0.32, rawU)),
    leap = sstep(0.24, 0.6, rawU),
    reachB = Math.max(0.9 * scale, horseGap(a, d), bodiesGap(a, d));
  if (rawU > LEAP_FROM && rawU < LEAP_TO && dist > reachB) {
    const k = (rawU - LEAP_FROM) / (LEAP_TO - LEAP_FROM),
      was = leapt(Math.max(0, k - dt / exchange.dur / (LEAP_TO - LEAP_FROM))),
      st = (dist - reachB) * ((leapt(k) - was) / (1 - was));
    a.x += nx * st;
    a.z += nz * st;
  }
  const arc = Math.sin(leap * Math.PI) * (0.5 + 0.35 * scale),
    gy = exchange.fy ?? groundAt(a.x, a.z);
  a.fixY = gy + arc - crouch * 0.22 * scale;
  attack.lean =
    crouch * 0.28 -
    Math.sin(leap * Math.PI) * 0.45 * (1 - leap) +
    (rawU > 0.6 ? Math.sin(exchange.t * 26) * 0.09 * (1 - sstep(0.75, 1, rawU)) : 0) +
    leap * (1 - sstep(0.6, 0.75, rawU)) * 0.5;
  attack.w = 1;
  attack.cr = crouch;
  attack.reach = leap * (1 - sstep(0.6, 0.72, rawU));
  attack.jaw = sstep(0.3, 0.56, rawU) * (1 - sstep(0.6, 0.64, rawU));
  attack.worry = rawU > 0.6 ? 1 - sstep(0.82, 1, rawU) : 0;
}
