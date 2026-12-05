/**
 * Running melee duels: schedules brisk flurries of exchanges between two fighters while keeping
 * them circling, measuring weapon distance, and pressing/yielding ground without stepping into obstacles.
 * @module
 */

import { lerp } from '../math/scalar.js';

const PRESS = 1.25, // metres/s max ground pressure shift during a flurry
  DUEL_ROOM = 2.4, // metres maximum drift from where the duel opened
  REGAIN = 0.95, // metres/s rate at which duelists recover toward their held ground
  CIRCLE = 0.85, // radians/s circling angular speed between flurries
  OUT_OF_MEASURE = 0.26, // metres beyond weapon contact distance kept between flurries
  BREAK_OFF = 0.36, // probability a strike ends a flurry
  CLOSING = 0.32; // seconds before an exchange when the pair close into measure

/**
 * Creates a stateful runner for multi-exchange duels.
 * @param {object} options
 * @param {(attacker: object, defender: object, kind?: string, dur?: number) => object | null} options.startAttack Starts one melee exchange.
 * @param {(x: number, z: number, radius: number) => boolean} [options.collide] Obstacle test at `(x, z)` with `radius`.
 * @param {(x: number, y: number, salt: number) => number} options.hash Deterministic `[0, 1)` hash function.
 * @param {(a: object, b: object) => number} options.duelMeasure Preferred sword-measure distance between `a` and `b`.
 * @param {(actor: object, dust?: number, sweat?: number, blood?: number, scorch?: number) => void} [options.addWear] Progressive battle-wear accumulator.
 * @returns {{ duels: object[], startDuel: Function, updateDuels: (dt: number) => void, clear: () => void }}
 */
export function createMeleeDuels({ startAttack, collide = () => false, hash, duelMeasure, addWear = () => {} }) {
  const duels = [];

  function startDuel(a, b, dur, end, endBy, seed) {
    duels.push({
      a,
      b,
      t: 0,
      dur: dur || 6,
      end: end || null,
      endBy: endBy || 'a',
      n: 0,
      gap: 0.24,
      seed,
      cur: null,
      circ: 0,
      circTo: CIRCLE,
      spell: 0.55,
      spells: 0,
      measure: 0,
      hx: 0,
      hz: 0,
      press: 0,
    });
  }

  function updateDuels(dt) {
    for (let i = duels.length - 1; i >= 0; i--) {
      const D = duels[i];
      D.t += dt;
      const left = D.dur - D.t,
        a = D.a,
        b = D.b;
      if (a.pose === 'dead' || b.pose === 'dead' || left <= 0) {
        duels.splice(i, 1);
        continue;
      }
      addWear(a, dt * 0.018, dt * 0.045, 0, 0);
      addWear(b, dt * 0.018, dt * 0.045, 0, 0);
      if (D.cur && D.cur.t >= D.cur.dur) D.cur = null;
      if (!D.cur) {
        const dx = b.x - a.x,
          dz = b.z - a.z,
          dist = Math.hypot(dx, dz) || 1,
          mx = (a.x + b.x) / 2,
          mz = (a.z + b.z) / 2,
          reach = duelMeasure(a, b);
        if ((D.spell -= dt) <= 0) {
          const h = hash(D.spells++, D.seed, 84);
          D.circTo = h < 0.32 ? 0 : (h < 0.66 ? 1 : -1) * CIRCLE * (0.65 + 0.4 * hash(D.spells, D.seed, 86));
          D.spell = 0.42 + 0.65 * hash(D.spells, D.seed, 85);
        }
        D.circ += (D.circTo - D.circ) * Math.min(1, dt * 6);
        const closing = D.gap < CLOSING;
        D.measure += ((closing ? -0.05 : OUT_OF_MEASURE) - D.measure) * Math.min(1, dt * (closing ? 7 : 3.5));
        const ang = Math.atan2(dx, dz) + dt * D.circ,
          r = lerp(dist, reach + D.measure, Math.min(1, dt * 4.8)) / 2;
        D.ox ??= mx;
        D.oz ??= mz;
        const hx = D.hx + Math.sin(ang) * D.press * dt,
          hz = D.hz + Math.cos(ang) * D.press * dt;
        if (
          Math.hypot(hx, hz) > DUEL_ROOM ||
          collide(D.ox + hx + Math.sin(ang) * r * Math.sign(D.press), D.oz + hz + Math.cos(ang) * r * Math.sign(D.press), 0.4)
        )
          D.press = -D.press;
        else {
          D.hx = hx;
          D.hz = hz;
        }
        const gx = D.ox + D.hx - mx,
          gz = D.oz + D.hz - mz,
          off = Math.hypot(gx, gz),
          k = off > 1e-4 ? Math.min(off, REGAIN * dt) / off : 0,
          cx = mx + gx * k,
          cz = mz + gz * k;
        const ax = cx - Math.sin(ang) * r,
          az = cz - Math.cos(ang) * r,
          bx = cx + Math.sin(ang) * r,
          bz = cz + Math.cos(ang) * r;
        if (!collide(ax, az, 0.35)) {
          a.x = ax;
          a.z = az;
        }
        if (!collide(bx, bz, 0.35)) {
          b.x = bx;
          b.z = bz;
        }
        a.yaw = ang;
        b.yaw = ang + Math.PI;
        a.turn = b.turn = NaN;
        if ((D.gap -= dt) <= 0) {
          const h1 = hash(D.n, D.seed, 77),
            fin = D.end && left < 1.45;
          if (fin) {
            D.cur = startAttack(D.endBy === 'b' ? b : a, D.endBy === 'b' ? a : b, D.end);
            D.end = null;
            D.dur = D.t + 1.3;
          } else if (left > 1.5 + (D.end ? 1.3 : 0)) {
            const atk = (D.n + (h1 > 0.82 ? 1 : 0)) % 2 === 0 ? a : b;
            D.cur = startAttack(atk, atk === a ? b : a, h1 < 0.74 ? 'parry' : 'dodge', 0.96 + h1 * 0.24);
            D.n++;
            D.gap = hash(D.n, D.seed, 87) < BREAK_OFF ? 0.78 + 0.58 * hash(D.n, D.seed, 88) : 0.1 + hash(D.n, D.seed, 78) * 0.28;
            D.press = (atk === a ? 1 : -1) * hash(D.n, D.seed, 80) * PRESS * 0.5;
          }
        }
      }
    }
  }

  function clear() {
    duels.length = 0;
  }

  return { duels, startDuel, updateDuels, clear };
}
