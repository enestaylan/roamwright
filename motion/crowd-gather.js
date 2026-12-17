/**
 * People about a town do not stand alone at even spaces facing nowhere: they stop in knots of two to four to talk, turned to
 * one another, and the rest stand at their business, or stop on their way a while. These passes take a planner's plain crowd
 * records (`crowd-stander.js`, `crowd-routine.js`) and draw its idle standers together into knots and give some of its
 * pacers halts, each from a stream of its own seed, so the planner's own draws (and all it lays after) are unchanged and a
 * place looks the same on every visit.
 * @module
 */

import { TAU } from '../math/scalar.js';
import { mulberry32 } from '../math/random.js';

/** A knots' or halts' seed from a place (metres) and a salt: the same place always draws the same knots. */
export function seedAt(x, z, salt = 0) {
  return (Math.imul(Math.round(x * 8), 73856093) ^ Math.imul(Math.round(z * 8), 19349663) ^ Math.imul(salt + 1, 83492791)) | 0;
}

/** How knots are made: the shares of one, two, three and four together, and the room between them (metres, radians). */
export const KNOTS = Object.freeze({
  sizes: [0.3, 0.36, 0.23, 0.11],
  reach: 26, // the farthest someone is drawn from their own spot to join a knot
  radius: [0.52, 0.09], // a knot's middle to each in it: the first, and more for each beyond two
  radiusJitter: 0.12,
  spread: 0.5, // how far each stands from an even share of the ring
  turn: 0.32, // how far each faces from the middle
  ground: 0.25, // standers on ground heights further apart than this (a deck and the street) never join
  apart: 2.4, // the least room between two knots' middles: one put nearer an earlier knot stands alone
});

/** Whether a record stands still where it was put, at ease (waiting or talking): those a knot may take. */
export function idleStander(g) {
  return !g.legs && !(g.sp > 0) && !g.r && !g.speed && (g.role === 'talk' || g.role === 'wait');
}

function pickSize(sizes, v) {
  for (let i = 0; i < sizes.length; i++) {
    v -= sizes[i];
    if (v < 0) return i + 1;
  }
  return sizes.length;
}

/**
 * Draws a crowd's idle standers together into knots round the spot of the first of each, who all face its middle and talk;
 * those left alone wait, facing their business when the caller can say where it is. Records are changed in place; none is
 * added or taken away.
 *
 * @param {object[]} folk Plain crowd records.
 * @param {number} seed The knots' own stream.
 * @param {object} [options]
 * @param {(g: object) => boolean} [options.takes=idleStander] Which records a knot may take.
 * @param {(x: number, z: number) => ({ x: number, z: number } | null)} [options.businessAt] Where one standing alone at (x, z)
 *   looks: a stall, a door, the water; null to keep their facing.
 * @param {(x: number, z: number) => boolean} [options.clearAt] Whether someone may stand at (x, z); a knot's place that is not
 *   clear keeps that member where they were.
 * @param {Partial<typeof KNOTS>} [options.shape]
 * @returns {number} How many knots were made.
 */
export function gatherKnots(folk, seed, { takes = idleStander, businessAt = null, clearAt = null, shape = {} } = {}) {
  const K = { ...KNOTS, ...shape },
    R = mulberry32(seed),
    idle = [];
  for (const g of folk) if (takes(g)) idle.push(g);
  const taken = new Uint8Array(idle.length),
    near = [],
    centres = [],
    reach2 = K.reach * K.reach,
    apart2 = K.apart * K.apart;
  let knots = 0;
  for (let i = 0; i < idle.length; i++) {
    if (taken[i]) continue;
    taken[i] = 1;
    const first = idle[i];
    let want = pickSize(K.sizes, R()) - 1;
    for (let k = 0; k < centres.length && want > 0; k += 2)
      if ((centres[k] - first.ax) ** 2 + (centres[k + 1] - first.az) ** 2 < apart2) want = 0;
    near.length = 0;
    // the nearest still free on the same ground, nearest first
    for (let j = i + 1; j < idle.length && want > 0; j++) {
      const o = idle[j];
      if (taken[j] || Math.abs((o.ground ?? 0) - (first.ground ?? 0)) > K.ground) continue;
      const d2 = (o.ax - first.ax) ** 2 + (o.az - first.az) ** 2;
      if (d2 < reach2) near.push(d2, j);
    }
    const members = [first];
    while (members.length <= want && near.length) {
      let best = 0;
      for (let k = 2; k < near.length; k += 2) if (near[k] < near[best]) best = k;
      const j = near[best + 1];
      near.splice(best, 2);
      taken[j] = 1;
      members.push(idle[j]);
    }
    if (members.length === 1) {
      first.role = 'wait';
      const at = businessAt?.(first.ax, first.az);
      if (at) first.yaw = Math.atan2(at.x - first.ax, at.z - first.az) + (R() - 0.5) * K.turn;
      continue;
    }
    knots++;
    const n = members.length,
      cx = first.ax,
      cz = first.az,
      r = K.radius[0] + K.radius[1] * (n - 2) + (R() - 0.5) * K.radiusJitter,
      a0 = R() * TAU;
    centres.push(cx, cz);
    for (let k = 0; k < n; k++) {
      const g = members[k],
        a = a0 + (k * TAU) / n + (R() - 0.5) * K.spread,
        x = cx + Math.sin(a) * r,
        z = cz + Math.cos(a) * r,
        turn = (R() - 0.5) * K.turn;
      if (!clearAt || clearAt(x, z)) {
        g.ax = g.bx = x;
        g.az = g.bz = z;
        g.yaw = Math.atan2(cx - x, cz - z) + turn;
      }
      g.role = 'talk';
      // a knot breaks up as one, when its first goes in
      if (first.home !== undefined) g.home = first.home;
      else delete g.home;
    }
  }
  return knots;
}

/** How halts are given: the share of pacers who stop, and how long they stand at each end (seconds). */
export const HALTS = Object.freeze({ share: 0.45, halt: [2.5, 9] });

/**
 * Gives a share of a crowd's pacers halts at the ends of their ways (`crowd-routine.js`), so people are seen stopping and
 * going on rather than all walking for ever. Records are changed in place.
 *
 * @param {object[]} folk Plain crowd records.
 * @param {number} seed The halts' own stream.
 * @param {{ share?: number, halt?: [number, number], takes?: (g: object) => boolean }} [options]
 * @returns {number} How many pacers were given halts.
 */
export function haltPacers(folk, seed, { share = HALTS.share, halt = HALTS.halt, takes = g => !g.steady } = {}) {
  const R = mulberry32(seed);
  let n = 0;
  for (const g of folk) {
    if (g.legs || g.r || !(g.sp > 0) || !takes(g)) continue;
    const stops = R() < share,
      wait = halt[0] + R() * halt[1];
    if (!stops) continue;
    g.halt = wait;
    n++;
  }
  return n;
}
