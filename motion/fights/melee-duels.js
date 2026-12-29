/**
 * Running melee duels: schedules brisk flurries of exchanges between two fighters while keeping
 * them circling, measuring weapon distance, and pressing/yielding ground without stepping into obstacles.
 *
 * ```js
 * const { startDuel, updateDuels } = createMeleeDuels({ startAttack() {}, hash: createHash(3), duelMeasure: () => 1.6 });
 * ```
 *
 * @level part
 * @need two swordsmen who circle, close in and trade blows for as long as I like
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';
import { turnFighter } from './melee-reach.js';

const PRESS = 1.25, // metres/s max ground pressure shift during a flurry
  DUEL_ROOM = 2.4, // metres maximum drift from where the duel opened
  COMES = 3.6, // metres/s either goes at the most to come into measure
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

  function startDuel(a, foe, dur, end, endBy, seed) {
    duels.push({
      a,
      b: foe,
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
      const duel = duels[i];
      duel.t += dt;
      const left = duel.dur - duel.t,
        first = duel.a,
        second = duel.b;
      if (first.pose === 'dead' || second.pose === 'dead' || left <= 0) {
        duels.splice(i, 1);
        continue;
      }
      addWear(first, dt * 0.018, dt * 0.045, 0, 0);
      addWear(second, dt * 0.018, dt * 0.045, 0, 0);
      if (duel.cur && duel.cur.t >= duel.cur.dur) duel.cur = null;
      if (!duel.cur) {
        const dx = second.x - first.x,
          dz = second.z - first.z,
          dist = Math.hypot(dx, dz) || 1,
          mx = (first.x + second.x) / 2,
          mz = (first.z + second.z) / 2,
          reach = duelMeasure(first, second);
        if ((duel.spell -= dt) <= 0) {
          const h = hash(duel.spells++, duel.seed, 84);
          duel.circTo = h < 0.32 ? 0 : (h < 0.66 ? 1 : -1) * CIRCLE * (0.65 + 0.4 * hash(duel.spells, duel.seed, 86));
          duel.spell = 0.42 + 0.65 * hash(duel.spells, duel.seed, 85);
        }
        duel.circ += (duel.circTo - duel.circ) * Math.min(1, dt * 6);
        const closing = duel.gap < CLOSING;
        duel.measure += ((closing ? -0.05 : OUT_OF_MEASURE) - duel.measure) * Math.min(1, dt * (closing ? 7 : 3.5));
        const ang = Math.atan2(dx, dz) + dt * duel.circ,
          near = (reach + duel.measure - dist) * Math.min(1, dt * 4.8),
          radius = (dist + clamp(near, -2 * COMES * dt, 2 * COMES * dt)) / 2;
        duel.ox ??= mx;
        duel.oz ??= mz;
        const hx = duel.hx + Math.sin(ang) * duel.press * dt,
          hz = duel.hz + Math.cos(ang) * duel.press * dt;
        if (
          Math.hypot(hx, hz) > DUEL_ROOM ||
          collide(
            duel.ox + hx + Math.sin(ang) * radius * Math.sign(duel.press),
            duel.oz + hz + Math.cos(ang) * radius * Math.sign(duel.press),
            0.4,
          )
        )
          duel.press = -duel.press;
        else {
          duel.hx = hx;
          duel.hz = hz;
        }
        const gx = duel.ox + duel.hx - mx,
          gz = duel.oz + duel.hz - mz,
          off = Math.hypot(gx, gz),
          k = off > 1e-4 ? Math.min(off, REGAIN * dt) / off : 0,
          cx = mx + gx * k,
          cz = mz + gz * k;
        const ax = cx - Math.sin(ang) * radius,
          az = cz - Math.cos(ang) * radius,
          bx = cx + Math.sin(ang) * radius,
          bz = cz + Math.cos(ang) * radius;
        if (!collide(ax, az, 0.35)) {
          first.x = ax;
          first.z = az;
        }
        if (!collide(bx, bz, 0.35)) {
          second.x = bx;
          second.z = bz;
        }
        turnFighter(first, ang, dt);
        turnFighter(second, ang + Math.PI, dt);
        if ((duel.gap -= dt) <= 0) {
          const drawn = hash(duel.n, duel.seed, 77),
            fin = duel.end && left < 1.45;
          if (fin) {
            duel.cur = startAttack(duel.endBy === 'b' ? second : first, duel.endBy === 'b' ? first : second, duel.end);
            duel.end = null;
            duel.dur = duel.t + 1.3;
          } else if (left > 1.5 + (duel.end ? 1.3 : 0)) {
            const atk = (duel.n + (drawn > 0.82 ? 1 : 0)) % 2 === 0 ? first : second;
            duel.cur = startAttack(atk, atk === first ? second : first, drawn < 0.74 ? 'parry' : 'dodge', 0.96 + drawn * 0.24);
            duel.n++;
            duel.gap =
              hash(duel.n, duel.seed, 87) < BREAK_OFF
                ? 0.78 + 0.58 * hash(duel.n, duel.seed, 88)
                : 0.1 + hash(duel.n, duel.seed, 78) * 0.28;
            duel.press = (atk === first ? 1 : -1) * hash(duel.n, duel.seed, 80) * PRESS * 0.5;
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
