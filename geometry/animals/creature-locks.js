/**
 * The outer hair of a long coat: tufts of guard hairs rooted all over a sculpted skin (creature-skin.js), each lying the way the coat grows there and
 * standing a little off it, so that a shaggy animal's outline is broken by its hair and its ruff has depth. A tuft is one sheet, which the hide's
 * material cuts into hairs (rendering/materials/coat-hairs.js), and follows the bones its root follows.
 *
 * @level part
 * @module
 */

import { hashNumber } from '../../math/numbers/random.js';
import { COAT_CODE, tuftTag } from './coat-tags.js';
import { drawStrand } from './creature-hair.js';

const TURN = 64, // locks between two yields
  SOFT = 0.72, // how far a lock is lit as the coat it lies in
  ARCH = 0.35, // how much of a lock's lift is left at its tip
  BROAD = 1.4; // how much broader a tuft is drawn than the lock asked for: some of its sheet falls between its hairs

/**
 * @typedef {object} CoatGrowth What grows at a place of the skin; one record, written anew at each call.
 * @property {number} dense How thick the locks stand there, 0 to 1.
 * @property {number} length
 * @property {number} half Half a lock's width where it is widest.
 * @property {number} lift How far it stands off the skin, in its own lengths.
 * @property {number} [fall] How far it hangs from its root and does not lie along the skin, 0 to 1: a beard, a tail's switch.
 * @property {number} [raised] The bone its tip is raised by (hackles), or -1.
 */

/**
 * The long hair of a creature as single locks, each rooted in its skin and lying as the hair does there: a ruff, a beard, a mane, a
 * shaggy flank.
 *
 * @returns {Generator<void, void>} Drawn in steps (`runtime/frames/in-steps.js`).
 * @param {import('../builder/builder.js').GB} builder The builder, its frame in the creature's own lengths.
 * @param {object} skin A skin of `skinFrom` (`geometry/animals/creature-skin.js`).
 * @param {object} o
 * @param {number} o.count How many locks.
 * @param {number} o.steps Pieces to a lock.
 * @param {number} o.seed Which locks they are: the same seed, the same coat.
 * @param {(at: number[], n: number[], out: CoatGrowth) => void} o.grow Writes how thickly and how long the hair grows at a point.
 * @param {(at: number[], n: number[], out: number[]) => void} o.lay Writes the way the hair lies there.
 * @param {Function} o.colour The colour at a point.
 * @param {boolean} [o.wool=false] Whether it is a fleece.
 * @param {number} [o.scale=1] Metres to one of the creature's own lengths, by which the material tells long hair from short.
 */
function* creatureLocks(builder, skin, { count, steps, seed, grow, lay, colour, wool = false, scale = 1 }) {
  const { position: lockPoints, normal: normals, index, skinIndex, skinWeight, open } = skin,
    growth = { dense: 0, length: 0, half: 0, lift: 0, fall: 0, raised: -1 },
    sums = new Float32Array(index.length / 3),
    at = [0, 0, 0],
    n = [0, 0, 0],
    way = [0, 0, 0],
    mean = (from, out, a, c, d, u, v) => {
      for (let i = 0; i < 3; i++) out[i] = from[a + i] * (1 - u - v) + from[c + i] * u + from[d + i] * v;
    };
  let whole = 0;
  for (let t = 0; t < index.length; t += 3) {
    if (t % (TURN * 24) === 0) yield;
    const a = index[t] * 3,
      c = index[t + 1] * 3,
      d = index[t + 2] * 3,
      ux = lockPoints[c] - lockPoints[a],
      uy = lockPoints[c + 1] - lockPoints[a + 1],
      uz = lockPoints[c + 2] - lockPoints[a + 2],
      vx = lockPoints[d] - lockPoints[a],
      vy = lockPoints[d + 1] - lockPoints[a + 1],
      vz = lockPoints[d + 2] - lockPoints[a + 2];
    mean(lockPoints, at, a, c, d, 1 / 3, 1 / 3);
    mean(normals, n, a, c, d, 1 / 3, 1 / 3);
    grow(at, n, growth);
    whole += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) * growth.dense;
    sums[t / 3] = whole;
  }
  if (!whole) return;
  let tri = 0;
  for (let i = 0; i < count; i++) {
    if (i % TURN === 0) yield;
    const chance = k => hashNumber(i * 6.13 + k * 1.73 + seed),
      target = ((i + chance(0)) / count) * whole;
    while (tri < sums.length - 1 && sums[tri] < target) tri++;
    const [first, second, third] = [index[tri * 3], index[tri * 3 + 1], index[tri * 3 + 2]],
      root = Math.sqrt(chance(1)),
      u = root * (1 - chance(2)),
      v = root * chance(2);
    mean(lockPoints, at, first * 3, second * 3, third * 3, u, v);
    mean(normals, n, first * 3, second * 3, third * 3, u, v);
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    for (let k = 0; k < 3; k++) n[k] /= l;
    grow(at, n, growth);
    if (growth.length <= 0) continue;
    lay(at, n, way);
    // in the skin, and turned a little to one side or the other as no two locks lie alike
    const out = way[0] * n[0] + way[1] * n[1] + way[2] * n[2];
    for (let k = 0; k < 3; k++) way[k] -= n[k] * out;
    const wl = Math.hypot(way[0], way[1], way[2]);
    if (wl < 1e-3 && !growth.fall) continue;
    const turn = (chance(3) - 0.5) * 0.75,
      ct = Math.cos(turn) / (wl || 1),
      st = Math.sin(turn) / (wl || 1),
      dir = [
        way[0] * ct + (n[1] * way[2] - n[2] * way[1]) * st,
        way[1] * ct + (n[2] * way[0] - n[0] * way[2]) * st,
        way[2] * ct + (n[0] * way[1] - n[1] * way[0]) * st,
      ],
      long = growth.length * (0.65 + 0.6 * chance(4)),
      lift = growth.lift * long * (0.5 + chance(5)),
      points = [],
      outs = [];
    if (growth.fall) {
      const f = growth.fall;
      for (let k = 0; k < 3; k++) dir[k] = dir[k] * (1 - f) + (k === 1 ? -f : 0.24 * f * (chance(9 + k) - 0.5));
    }
    for (let s = 0; s <= steps; s++) {
      const t = s / steps,
        off = lift * (Math.sin(Math.PI * t * 0.62) * (1 - ARCH) + ARCH * t) - 0.1 * growth.half;
      points.push([at[0] + dir[0] * long * t + n[0] * off, at[1] + dir[1] * long * t + n[1] * off, at[2] + dir[2] * long * t + n[2] * off]);
      outs.push(n.slice());
    }
    const place = at.slice(),
      face = n.slice(),
      tone = chance(6),
      lit = open[first] * (1 - u - v) + open[second] * u + open[third] * v,
      nearest = (1 - u - v > Math.max(u, v) ? first : u > v ? second : third) * 4,
      weight = k => skinWeight[nearest + k] / 255,
      raised = growth.raised,
      tuft = {
        angle: Math.max(0, Math.atan2(-dir[1], -dir[2])),
        length: long * scale,
        kind: Math.floor(chance(12) * COAT_CODE.kinds),
        wool,
      };
    drawStrand(
      builder,
      { points, outs },
      {
        half: BROAD * growth.half * (0.65 + 0.8 * chance(7)),
        turn: (chance(8) - 0.5) * 0.6,
        soft: SOFT,
        tuft: (side, t) => tuftTag(tuft, side, t),
        colour: t => colour(place, face, lit, tone, t),
        bind: t => {
          const whole = weight(0) + weight(1) + (raised < 0 ? weight(2) : 0),
            up = raised < 0 ? 0 : t;
          return [
            skinIndex[nearest],
            (weight(0) / whole) * (1 - up),
            skinIndex[nearest + 1],
            0,
            raised < 0 ? skinIndex[nearest + 2] : raised,
            raised < 0 ? weight(2) / whole : up,
          ];
        },
      },
    );
  }
}

export { creatureLocks };
