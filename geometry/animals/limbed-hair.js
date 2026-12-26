/**
 * The hair of a great beast (limbed-body.js): a mane that falls round its neck in tufts, and stiff bristles over its back. Hair grows in tufts: some locks
 * leave the skin side by side, fall as their own weight takes them over the neck and the shoulder (creature-hair.js), and draw together lower down, so
 * that they hang in ropes, thick at the root and thin to nothing at the tip. No lock is alone, and none is a string.
 *
 * @level part
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { fallStrand } from './creature-hair.js';
import { shade } from './hide-colours.js';
import { HIDE } from './hide-tags.js';
import { NAPES } from './limbed-landmarks.js';
import { boneOf, onSkin } from './on-skin.js';
import { SAURIAN as S, sectionAt } from './saurian-landmarks.js';

const FAR = 2,
  HAIRS = 26, // hairs drawn across one lock
  FACE = 0.55, // how far a lock's two edges turn away, as a round of hair does
  LAG = 0.65, // how much of a lock's tip stays with the body as its root turns with the neck or the skull
  OVER = 0.2, // radians across the middle of the back from which locks still fall to this side, so that no parting is bare
  CROWN = 0.7, // radians from the middle of the skull as far as which hair grows on it: none leaves the temple or the brow
  // the bone nearer the body that a lock's tip lags with, by the one its root is fast to
  BODYWARD = { [S.head]: S.neck, [S.neck2]: S.neck, [S.neck]: S.chest };

/** The bone a lock's tip lags with: by the table on a short neck; on a long one, whose own bones are among `names`, the next one down it. */
function bodyward(bone, names) {
  const long = NAPES.filter(name => names.includes(name));
  if (!long.length) return BODYWARD[bone] ?? bone;
  const down = ['chest', 'neck', ...long, 'neck2', 'head'],
    at = down.indexOf(names[bone]);
  return at > 0 ? names.indexOf(down[at - 1]) : bone;
}

/** The point of the back, the flank or, past the trunk's end, the skull at a place along the body, `around` radians from the top, and the way out there. */
function onBody({ build, field }, z, around) {
  const { row, back } = sectionAt(build.trunk, z),
    beyond = Math.max(0, z - build.trunk.at(-1)[1]),
    way = unit([Math.sin(around), back[0] * Math.cos(around), back[1] * Math.cos(around)]),
    at = onSkin(
      field,
      [0, row[0] - beyond * Math.tan(build.head.slope), row[1] + beyond],
      way,
      lerp(row[2], row[4], Math.abs(Math.sin(around))),
    );
  return { at, way };
}

/**
 * One lock, seen from either side: a band that is broadest a little way down and runs out to a point.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder
 * @param {number[][]} points Its line, in metres. @param {number[][]} outs The way out of the body at each point.
 * @param {object} o
 * @param {number} o.half Half its breadth, metres. @param {number[]} o.colour @param {number} o.first Which hair it begins at.
 * @param {[number, number]} o.bones The bone its root is fast to, and the one its tip lags with.
 * @param {number} o.turn How far it is turned about its own line, radians. @param {number} o.wet
 */
function lock(builder, points, outs, { half, colour, bones: [root, lag], first, turn, wet }) {
  const last = points.length - 1,
    rows = points.map((p, i) => {
      const t = i / last,
        along = unit(points[Math.min(last, i + 1)].map((v, c) => v - points[Math.max(0, i - 1)][c])),
        flat = unit(cross(along, outs[i])),
        face = unit(cross(flat, along)),
        own = turn * (0.4 + 0.6 * t),
        across = flat.map((v, c) => v * Math.cos(own) + face[c] * Math.sin(own)),
        front = face.map((v, c) => v * Math.cos(own) - flat[c] * Math.sin(own)),
        wide = half * Math.min(1, 0.3 + 2.6 * t) * (1 - t ** 2.6);
      return { p, t, across, front, wide };
    });
  // one sheet: a hide is drawn from both sides
  const ring = rows.map(({ p, t, across, front, wide }) =>
    [-1, 1].map(k =>
      builder.point(
        p.map((v, c) => v + across[c] * k * wide),
        unit(front.map((v, c) => v + across[c] * k * FACE)),
        shade(colour, lerp(0.5, 1.2, Math.min(1, 1.5 * t))),
        [first + (k + 1) * 0.5 * HAIRS, t, HIDE.hair, wet],
        [root, lag, 1 - LAG * t],
      ),
    ),
  );
  for (let i = 0; i < last; i++) {
    const [a, b] = ring[i],
      [c, d] = ring[i + 1];
    builder.index.push(a, b, d, a, d, c);
  }
}

function mane(builder, body) {
  const { build, colours, level, field } = body,
    { mane: hair } = build;
  if (!hair) return;
  const rng = mulberry32(17),
    near = level > FAR,
    { hip } = build,
    many = Math.round(hair.count * (near ? 1 : 0.45)),
    locks = near ? 5 : 2,
    steps = near ? 11 : 5,
    metres = p => p.map(v => v * hip);
  for (let i = 0; i < many; i++)
    for (const side of [-1, 1]) {
      const z = lerp(hair.from, hair.to, (i + rng()) / many),
        // most of it along the crest, thinner down the side of the neck
        around = ((z > build.trunk.at(-1)[1] ? CROWN : hair.wide) + OVER) * rng() ** 1.35 - OVER,
        thin = 1 - 0.45 * (around / hair.wide) ** 2,
        long = hair.long * thin * lerp(0.62, 1, rng()),
        tone = 0.72 + 0.56 * rng(),
        drift = (rng() - 0.5) * 0.5,
        fall = (at, way, length) =>
          // it lies along the skin from its root, out to its own side and a little to the tail
          fallStrand(
            field,
            at,
            unit([0.45 * way[0] + 0.9 * Math.cos(around), 0.45 * way[1] - 0.8 * Math.sin(around), 0.45 * way[2] + drift - 0.3]),
            {
              length,
              steps,
              weight: 0.9,
              off: 0.012 + 0.03 * rng(),
              comb: [0.1, 0, drift * 0.6],
            },
          ),
        root = onBody(body, z, around),
        rope = fall(root.at, root.way, long),
        bone = boneOf(build, z, body.bones),
        kind = { bones: [bone, bodyward(bone, body.bones)], wet: 0.35 };
      for (let n = 0; n < locks; n++) {
        const own = onBody(body, z + (rng() - 0.5) * 0.07, Math.max(-OVER, around + (rng() - 0.5) * 0.3)),
          stray = rng() < 0.16,
          { points, outs } = fall(own.at, own.way, long * lerp(0.7, 1.06, rng())),
          gathered = points.map((p, s) => {
            const u = s / steps,
              share = stray ? 0.2 * u : 0.86 * Math.min(1, 1.5 * u) ** 1.4;
            return p.map((v, c) =>
              lerp(v, rope.points[s][c] + (c === 1 ? p[1] - points[0][1] - rope.points[s][1] + rope.points[0][1] : 0), share),
            );
          });
        lock(
          builder,
          gathered.map(([x, y, at]) => metres([side * x, Math.max(0.012, y), at])),
          outs.map(([x, y, at]) => [side * x, y, at]),
          {
            ...kind,
            half: hair.thick * hip * (stray ? 0.4 : lerp(0.7, 1.25, rng())) * (near ? 1 : 1.9),
            colour: shade(colours.crest, tone * lerp(0.8, 1.2, rng())),
            first: Math.floor(rng() * 900),
            turn: (rng() - 0.5) * 1.5,
          },
        );
      }
    }
}

/** Stiff hairs in clumps of two or three, each thick at its root in the skin, that lean and bend to the tail. */
function bristles(builder, body) {
  const { build, colours, level } = body,
    { bristles: hairs } = build;
  if (!hairs) return;
  const rng = mulberry32(29),
    near = level > FAR,
    { hip } = build,
    clumps = Math.round((hairs.count / 2.4) * (near ? 1 : 0.4));
  for (let i = 0; i < clumps; i++) {
    const z = lerp(hairs.from, hairs.to, rng()),
      around = (rng() * 2 - 1) * 1.7 * rng() ** 0.35,
      bone = boneOf(build, z, body.bones),
      few = near ? 1 + Math.floor(rng() * 3) : 1;
    for (let n = 0; n < few; n++) {
      const { at, way } = onBody(body, z + 0.02 * (rng() - 0.5), Math.abs(around) + 0.06 * rng()),
        side = Math.sign(around) || 1,
        long = hairs.long * lerp(0.4, 1, rng()) * (1 - (0.5 * Math.abs(around)) / 1.7),
        root = [side * at[0], at[1], at[2]],
        to = unit([side * way[0] + 0.4 * (rng() - 0.5), way[1] + 0.1, way[2] - 0.6 - 0.4 * rng()]),
        line = u => root.map((v, c) => (v + to[c] * long * u + (c === 2 ? -0.28 : c === 1 ? -0.1 : 0) * long * u * u) * hip),
        thick = 0.0056 * hip * lerp(0.6, 1.1, rng()) * (near ? 1 : 1.6);
      builder.loft(
        [
          [...line(-0.06), 1.3 * thick],
          [...line(0.12), thick],
          [...line(0.55), 0.62 * thick],
          [...line(1), 0.06 * thick],
        ],
        {
          sides: 3,
          steps: 1,
          caps: false,
          // dark in the skin, horn-pale at the point
          color: u => shade(colours.crest, lerp(0.7, 2.1, u * u)),
          hide: (u, a) => [a * 5, u * 9, HIDE.horn, 0.3],
          bones: () => [bone, 0, 1],
        },
      );
    }
  }
}

/**
 * Draws a build's `mane` and its `bristles` into the skin; the two far levels have neither.
 *
 * @param {import('./hide-builder.js').HideBuilder} builder The skin they are drawn into, in metres.
 * @param {object} body `build`, `colours` (`crest` is the hair's), `level` and `field`, as `limbedWork` has them.
 */
function limbedHair(builder, body) {
  if (body.level < FAR) return;
  mane(builder, body);
  bristles(builder, body);
}

export { limbedHair };
