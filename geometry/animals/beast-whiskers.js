/**
 * A beast's whiskers: long stiff hairs in rows from the pads beside its nose, short and forward at the front of a row, long and swept out and back at its
 * end, and a few over each eye. Each is rooted in the skin, bends under its own weight and runs out to a point. No two are alike, nor are the two sides.
 *
 * @level part
 * @module
 */
import { hashNumber } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { BONE } from '../../motion/animals/quadruped-rig.js';
import { reachSkin } from './creature-drape.js';

/** The tag of a stiff hair, a whisker or a lash: it takes the light as hair does and has none of a coat's strands. */
const STIFF_TAG = 0.7;

const SIDES = 3, // a whisker is a thread of so many sides,
  PIECES = 6, // in so many straight pieces
  ROOTED = 0.012, // how deep in the skin it begins, in head lengths
  WAX = [0.55, 0.45, 0.36]; // the share of its colour it has at its root, where it is darkest

/**
 * @typedef {object} Whiskers The whiskers of a head's table, in head lengths, a place being [across, out from the face, along it].
 * @property {number[][]} pads The rows of a pad, from the top down: [across, out, along] of the hair nearest the nose, how many there are, and how steeply they
 *   leave it (out from the face over across).
 * @property {number[]} step How far each hair of a row is from the one before it: [across, out, along].
 * @property {number[]} long How long the shortest and the longest are.
 * @property {number} half Half the thickness at the root.
 * @property {number[]} colour
 * @property {number[]} [brow] [across, out, along] of those over the eye, how many, and how long.
 */

/**
 * Where each whisker of a head grows and which way it goes.
 *
 * @param {Whiskers} table
 * @param {(x: number, up: number, along: number) => number[]} head Where a point of the head is on the body (`beastHeadFrame`).
 * @param {object} field The body's field.
 * @returns {{ root: number[], way: number[], back: number[], long: number, bone: number, side: number }[]} `root` on the skin; `way` it leaves it in, and
 *   `back` it is bent towards along its length.
 */
function whiskerRoots(table, head, field) {
  const o = head(0, 0, 0),
    dir = (x, up, along) => unit(head(x, up, along).map((v, i) => v - o[i])),
    out = [],
    rooted = (from, way) => {
      const t = reachSkin(field, from, way, 1);
      return from.map((v, i) => v + way[i] * t);
    };
  for (const side of [1, -1]) {
    table.pads.forEach(([x, up, along, count, steep], row) => {
      for (let i = 0; i < count; i++) {
        const own = k => hashNumber(row * 5.1 + i * 2.7 + side * 1.9 + k * 0.77) - 0.5,
          u = count > 1 ? i / (count - 1) : 1,
          at = [x + table.step[0] * i, up + table.step[1] * i + 0.006 * own(1), along + table.step[2] * i + 0.006 * own(2)],
          inside = head(side * at[0] * 0.55, at[1], at[2] - 0.05);
        out.push({
          root: rooted(inside, dir(side * at[0] * 0.45, 0, 0.05)),
          way: dir(side * 0.9, steep + 0.1 * own(3), lerp(0.55, 0.1, u) + 0.12 * own(4)),
          back: dir(side * 0.35, -0.5 + 0.3 * own(5), lerp(-0.1, -0.75, u)),
          long: lerp(...table.long, u) * (1 + 0.3 * own(6)) * (row === table.pads.length - 1 ? 0.7 : 1),
          bone: BONE.lip,
          side,
        });
      }
    });
    if (table.brow) {
      const [x, up, along, count, long] = table.brow;
      for (let i = 0; i < count; i++) {
        const own = k => hashNumber(i * 3.3 + side * 2.3 + k * 0.91) - 0.5;
        out.push({
          root: rooted(head(side * (x + 0.012 * i), up - 0.09, along - 0.09), dir(0, 0.75, 0.66)),
          way: dir(side * (0.2 + 0.22 * i), 0.85, 0.5 + 0.2 * own(1)),
          back: dir(side * (0.3 + 0.2 * i), -0.05, -0.8),
          long: long * (0.75 + 0.5 * (own(2) + 0.5)),
          bone: BONE.head,
          side,
        });
      }
    }
  }
  return out;
}

/**
 * Draws a head's whiskers.
 *
 * @param {import('../builder/builder.js').GB} builder The beast being built.
 * @param {number} k The head's length.
 * @param {Whiskers} table
 * @param {(x: number, up: number, along: number) => number[]} head
 * @param {object} field
 */
function whiskers(builder, k, table, head, field) {
  builder.tv = STIFF_TAG;
  for (const { root, way, back, long, bone } of whiskerRoots(table, head, field)) {
    const l = long * k,
      from = root.map((v, c) => v - way[c] * ROOTED * k),
      u = unit(cross(way, back)),
      w = cross(u, way),
      rings = Array.from({ length: PIECES + 1 }, (_, i) => {
        const t = i / PIECES,
          at = from.map((v, c) => v + l * (way[c] * (t - 0.22 * t * t) + back[c] * 0.42 * t * t)),
          thick = table.half * k * (1 - 0.9 * t),
          colour = table.colour.map((v, c) => v * lerp(WAX[c], 1, Math.min(1, t * 4)));
        return Array.from({ length: SIDES }, (__, j) => {
          const a = (j / SIDES) * TAU,
            n = u.map((v, c) => v * Math.cos(a) + w[c] * Math.sin(a));
          return [...at.map((v, c) => v + n[c] * thick), ...n, ...colour];
        });
      });
    for (let i = 0; i < PIECES; i++)
      for (let j = 0; j < SIDES; j++) {
        const m = (j + 1) % SIDES,
          [a, c, d, e] = [rings[i][j], rings[i][m], rings[i + 1][m], rings[i + 1][j]];
        for (const p of i + 1 < PIECES ? [a, c, d, a, d, e] : [a, c, d]) builder.raw(...p, bone, bone, 1);
      }
  }
}

export { STIFF_TAG, whiskerRoots, whiskers };
