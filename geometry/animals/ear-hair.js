/**
 * What stands on a cat's ear beside its shell (geometry/animals/animal-ear.js): the long pale hair that grows across the cup from its inner edge and shuts its
 * foot, and the little pocket of skin low on its outer edge. The hair is tufts, sheets the hide's material cuts into hairs.
 *
 * @level part
 * @module
 */
import { hashNumber } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { earSurface } from './animal-ear.js';
import { tuftTag } from './coat-tags.js';
import { drawStrand } from './creature-hair.js';

const PIECES = 2, // straight pieces along a tuft
  POCKET = { from: 0.1, to: 0.4, deep: 0.085, rows: 5 }, // the pocket: where on the ear's outer edge, and how far it stands out, in the ear's heights
  // Where the hair grows: how many tufts, between which heights on the ear, between which places across it (-1 its outer edge, 1 its inner), the way it goes
  // (up the ear, across it to its outer edge, out of its opening), its length in the ear's heights, and half a tuft's width
  GROWS = [
    { count: 22, t: [0.02, 0.66], s: [0.97, 0.78], way: [0.95, 0.42, 0.4], long: [0.42, 0.2], half: 0.045 },
    { count: 11, t: [0.0, 0.12], s: [0.7, -0.6], way: [0.9, 0.12, 0.5], long: [0.3, 0.2], half: 0.05 },
    { count: 6, t: [0.03, 0.36], s: [-0.95, -0.86], way: [0.8, -0.45, 0.4], long: [0.2, 0.1], half: 0.035 },
  ];
const FRINGE = { count: 34, half: 0.032, up: 0.985 }; // the tufts of a furred rim: how many, half a one's width, and how near the tip the last is

/**
 * @typedef {object} EarFur How an ear is haired where it is not as a cat's: pale hair in its cup, a bare rim.
 * @property {'pale' | 'dark'} [within] The colour of the hair in its cup; that at its foot is always pale.
 * @property {'pale' | 'dark'} [rim] The colour of the hair on its rim: the coat's own, or paler.
 * @property {'body' | 'dark'} [back] The colour of its back: the body's, or the dark one ears have.
 * @property {number} [lift] How far the long hair arches off the ear, as a share of its length (a cat's 0.16).
 * @property {number} [fringe] How long the hair that stands off its rim is, in the ear's heights; none if not given.
 */

/**
 * Draws the hair of an ear and its pocket.
 *
 * @param {import('../builder/builder.js').GB} builder The beast being built.
 * @param {import('./animal-ear.js').EarShell} shell The ear.
 * @param {object} o
 * @param {number} o.side 1 for the ear at x > 0, else -1.
 * @param {number[]} o.pale The colour of the long hair, linear.
 * @param {number[]} o.coat The colour of the ear's back and rim.
 * @param {number[]} [o.bright] That of the lightest hair, for a pale rim.
 * @param {boolean | EarFur} [o.fur] What of its hair is otherwise than a cat's.
 * @param {number} o.scale Metres to one of the shell's lengths, by which the material tells long hair from short.
 */
function earHair(builder, shell, { side, pale, coat, bright, scale, fur }) {
  const { up, across, front, height, bone } = shell,
    surface = earSurface(shell),
    bind = () => [bone, 1, bone, 0, bone, 0],
    lift = fur?.lift ?? 0.16,
    tuft = (t, s, dir, long, half, colour, own, lit) => {
      const root = surface.at(t, s, [0, 0, 0]),
        out = surface.normal(t, s, [0, 0, 0]),
        length = long * height,
        points = [],
        outs = [];
      for (let i = 0; i <= PIECES; i++) {
        const u = i / PIECES;
        // it leaves the skin steeply and bends over
        points.push(root.map((v, c) => v + length * (dir[c] * u + out[c] * lift * Math.sin(2.2 * u))));
        outs.push(lit ?? out);
      }
      const tag = { angle: Math.max(0, Math.atan2(-dir[1], -dir[2])), length: length * scale, kind: Math.floor(own * 8) };
      drawStrand(
        builder,
        { points, outs },
        {
          half: half * height,
          soft: 0.6,
          turn: (own - 0.5) * 0.7,
          tuft: (edge, u) => tuftTag(tag, edge, u),
          colour: u => colour.map(v => v * lerp(0.62, 1.05, u) * lerp(0.85, 1.12, own)),
          bind,
        },
      );
    },
    edging = coat.map((v, i) => lerp(v, (bright ?? pale)[i], 0.35)),
    within = fur?.within !== 'dark' ? pale : fur.rim === 'pale' ? edging : coat,
    // a direction of the ear: up it, across it towards its outer edge, out of its opening
    way = (a, o, f) => unit([0, 1, 2].map(c => up[c] * a - side * across[c] * o + front[c] * f));
  GROWS.forEach(({ count, t, s, way: [a, o, f], long, half }, bed) => {
    for (let i = 0; i < count; i++) {
      const r = k => hashNumber(i * 3.7 + bed * 11.3 + side * 1.7 + k),
        u = (i + r(0)) / count;
      tuft(
        lerp(...t, u),
        side * lerp(...s, u),
        way(a, o + 0.35 * (r(1) - 0.5), f + 0.3 * (r(2) - 0.5)),
        lerp(...long, u) * (0.75 + 0.5 * r(3)),
        half,
        bed && fur?.within === 'dark' ? pale : within,
        r(4),
      );
    }
  });
  if (fur?.fringe) fringe({ side, fur, colour: fur.rim === 'pale' ? edging : coat, tuft, way, lit: way(0.6, 0, 1) });
  pocket(builder, shell, surface, side, coat);
}

// The hair that stands off the rim all round, lit as the front of the ear is.
function fringe({ side, fur, colour, tuft, way, lit }) {
  for (let i = 0; i < FRINGE.count; i++) {
    const own = k => hashNumber(i * 5.3 + side * 2.9 + k),
      edge = (2 * (i + 0.2 + 0.6 * own(0))) / FRINGE.count - 1, // -1 the foot of the outer edge, 0 the tip, 1 the foot of the inner one
      t = (1 - Math.abs(edge)) ** 0.6,
      out = Math.sign(edge) * (1 - t ** 3);
    tuft(
      FRINGE.up * t,
      side * Math.sign(edge) * 0.97,
      way(0.55 + 0.45 * t, -0.75 * out + 0.4 * (own(1) - 0.5), 0.25 * (own(2) - 0.4)),
      fur.fringe * (0.7 + 0.6 * own(3)),
      FRINGE.half,
      colour,
      own(4),
      lit,
    );
  }
}

// The pocket on the outer edge: a fold that stands out and back from the edge and runs into it again above and below.
function pocket(builder, { across, front, height, tag, bone }, surface, side, coat) {
  const { from, to, deep, rows } = POCKET,
    row = i => {
      const u = i / rows,
        edge = surface.at(lerp(from, to, u), -side, [0, 0, 0]),
        open = Math.max(0, Math.sin(Math.PI * u)) ** 0.7,
        out = deep * height * open;
      return [edge, edge.map((v, c) => v - side * across[c] * out * 0.8 - front[c] * out * 0.6), lerp(0.55, 1, open)]; // lightest where it stands furthest out
    };
  builder.tv = tag;
  for (let i = 0; i < rows; i++) {
    const [a, c, lit] = row(i),
      [d, e, next] = row(i + 1);
    for (const p of side > 0 ? [a, c, e, a, e, d] : [a, e, c, a, d, e]) {
      const v = p === c ? lit : p === e ? next : 0.55;
      builder.raw(...p, ...front, coat[0] * v, coat[1] * v, coat[2] * v, bone, bone, 1);
    }
  }
}

export { earHair };
