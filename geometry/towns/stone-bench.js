/**
 * A long bench of stone as a public square has it: blocks set one beside the other with a joint between, their edges rounded and rubbed pale by who sits there, and what
 * people have put down on it for a moment: a paper cup, a bag, yesterday's paper. A kind of `buildFitting`. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { stoneBench } from 'roamwright/geometry/towns/stone-bench.js';
 *
 * const faces = new CityFaces();
 * stoneBench(faces, { long: 8, left: 5, pick: 0.4 }); // about the middle of the frame, five things on it; among the things of a street: `{ kind: 'wedgeBench', ... }`
 * stoneBench(new CityFaces(), { long: 2, low: 0.45, high: 0.45, left: 0 }); // a garden seat
 * stoneBench(new CityFaces(), { long: 14, low: 0.9, high: 0.9, every: 2, left: 0 }); // a terrace wall
 * ```
 *
 * @level part
 * @need a long stone bench with worn edges and things left on it
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const FOOT = 0.06, // metres the stone hangs over the ground
  DRAWN_IN = 0.14, // metres its long sides fall in on their way to the foot
  JOINT = 0.007, // metres of half a joint
  ROUND = 0.045, // metres of the radius of its edges
  ARC = [0, 0.25, 0.5, 0.75, 1].map(share => (share * Math.PI) / 2),
  BED = [0.03, 0.03, 0.032],
  PAPER = [0.74, 0.72, 0.66],
  LIDS = [0xf0eee8, 0x1d1b1a].map(colour => C(colour)),
  CUPS = [0xe9e4d8, 0x2f6b4f, 0xb7452f, 0x355f94].map(colour => C(colour)),
  BAGS = [0xa9845a, 0xd8d2c4, 0x23262b, 0xb23a3a].map(colour => C(colour)),
  TINS = [0xb02a2a, 0x2a5fa8, 0x9aa0a4].map(colour => C(colour));

// Half its cross-section from the foot over the rounded edge to the middle: `[out, up, how far it looks out, how far up]`.
function halfSection(wide, top) {
  const out = wide / 2,
    middle = [out - ROUND, top - ROUND],
    lean = Math.atan2(DRAWN_IN, top - FOOT); // its side looks a little down
  return [
    [out - DRAWN_IN, FOOT, Math.cos(lean), -Math.sin(lean)],
    ...ARC.map(angle => [middle[0] + Math.cos(angle) * ROUND, middle[1] + Math.sin(angle) * ROUND, Math.cos(angle), Math.sin(angle)]),
  ];
}

// One block from `u0` to `u1`, whose top climbs; its ends are drawn in a little, so that the joint has rounded lips.
function block(faces, [u0, u1], wide, [low, high], { stone, rubbed }) {
  const lip = 0.014,
    topAt = u => low + ((high - low) * (u - u0)) / (u1 - u0),
    ring = (u, less) => {
      const half = halfSection(wide - 2 * less, topAt(u) - less);
      return [...half, ...half.map(([out, up, across, over]) => [-out, up, -across, over]).reverse()].map(point => ({ u, point }));
    },
    rings = [ring(u0, lip), ring(u0 + lip, 0), ring(u1 - lip, 0), ring(u1, lip)],
    last = rings[0].length - 1;
  for (let i = 0; i + 1 < rings.length; i++)
    for (let k = 0; k < last; k++) {
      const four = [rings[i][k], rings[i + 1][k], rings[i][k + 1], rings[i + 1][k + 1]],
        ends = i === 0 ? [-0.7, 0] : i === 2 ? [0, 0.7] : [0, 0];
      // where hands and coats go over it the stone is paler and smooth
      const isEdge = i !== 1 || (k > 0 && k < last && Math.abs(k - last / 2) > 0.6);
      faces.use(SURFACE.granite, isEdge ? rubbed : stone, isEdge ? 0.08 : 0.34);
      faces.face(
        four.map(({ u, point: [out, up] }) => [u, up, out]),
        four.map(({ u, point: [out, up] }) => [u, k * 0.03 + up + Math.abs(out)]),
        four.map(({ point: [, , across, over] }, at) => [ends[at % 2], over, across]),
      );
    }
  // the ends themselves, seen in the joint and at both ends of the bench
  for (const [at, way] of [
    [rings[0], -1],
    [rings.at(-1), 1],
  ]) {
    // prettier-ignore
    faces.use(SURFACE.granite, stone, 0.4);
    for (let k = 0; k < last / 2 - 0.5; k++) {
      const [a, b, c, d] = [at[k], at[last - k], at[k + 1], at[last - k - 1]].map(({ u, point: [out, up] }) => [u, up, out]);
      faces.face(way > 0 ? [a, b, c, d] : [b, a, d, c]);
    }
  }
}

// What lies on it, each stood at `[u, v, out]`.
const LEFT = [
  function cup(faces, [u, v, out], chance) {
    faces.use(SURFACE.paint, CUPS[Math.floor(chance(1) * CUPS.length)], 0.1);
    faces.turned([u, v, out], [[0.027, 0], [0.038, 0.1]], { sides: 12 }); // prettier-ignore
    faces.use(SURFACE.paint, LIDS[Math.floor(chance(2) * LIDS.length)], 0);
    faces.turned([u, v, out], [[0.04, 0.098], [0.041, 0.106], [0.034, 0.117], [0, 0.118]], { sides: 12 }); // prettier-ignore
  },
  function bag(faces, [u, v, out], chance) {
    const [half, deep, high] = [0.1 + 0.05 * chance(1), 0.055, 0.24 + 0.1 * chance(2)],
      lean = 0.03 * (chance(3) - 0.5);
    faces.use(SURFACE.paint, BAGS[Math.floor(chance(4) * BAGS.length)], 0.25);
    // paper gives: its sides are pressed in, its mouth stands open
    const ring = (up, share, pinch) => [[-half * share, deep], [0, deep * pinch], [half * share, deep], [half * share, -deep], [0, -deep * pinch], [-half * share, -deep]].map(([a, b]) => [u + a + lean * up * 8, v + up, out + b]), // prettier-ignore
      rings = [ring(0, 0.96, 1), ring(high * 0.55, 1, 0.82), ring(high, 0.98, 1.12)];
    for (let i = 0; i + 1 < rings.length; i++)
      for (let k = 0; k < 6; k++) {
        const n = (k + 1) % 6;
        faces.face([rings[i][k], rings[i][n], rings[i + 1][k], rings[i + 1][n]]);
        faces.face([rings[i][n], rings[i][k], rings[i + 1][n], rings[i + 1][k]]);
      }
    for (const side of [deep * 1.1, -deep * 1.1]) {
      const hold = [[-0.045, high], [-0.035, high + 0.07], [0.035, high + 0.07], [0.045, high]].map(([a, b]) => [u + a, v + b, out + side]); // prettier-ignore
      for (let k = 0; k < 3; k++) faces.bar(hold[k], hold[k + 1], 0.003);
    }
  },
  function paper(faces, [u, v, out], chance) {
    const turn = chance(1) * 1.2 - 0.6,
      at = (a, b, up) => [u + a * Math.cos(turn) - b * Math.sin(turn), v + up, out + a * Math.sin(turn) + b * Math.cos(turn)];
    faces.use(SURFACE.paint, PAPER, 0.5);
    // folded once, its corner lifting
    faces.face([at(-0.14, 0.18, 0.006), at(0.14, 0.18, 0.02), at(-0.14, -0.18, 0.012), at(0.14, -0.18, 0.012)]);
    faces.face([at(-0.14, 0.18, 0), at(0.14, 0.18, 0), at(-0.14, 0.18, 0.006), at(0.14, 0.18, 0.02)]);
    faces.use(SURFACE.paint, [0.16, 0.16, 0.17], 0.4);
    faces.face([at(-0.11, 0.0, 0.0135), at(0.03, 0.0, 0.017), at(-0.11, -0.13, 0.0145), at(0.03, -0.13, 0.0145)]);
    for (let i = 0; i < 4; i++)
      faces.face([at(-0.11, 0.05 + i * 0.03, 0.0125 - i * 0.0012), at(0.1, 0.05 + i * 0.03, 0.0185 - i * 0.0004), at(-0.11, 0.04 + i * 0.03, 0.0125 - i * 0.0012), at(0.1, 0.04 + i * 0.03, 0.0185 - i * 0.0004)]); // prettier-ignore
  },
  function tin(faces, [u, v, out], chance) {
    faces.use(SURFACE.metal, TINS[Math.floor(chance(1) * TINS.length)], 0.1);
    faces.turned([u, v, out], [[0.026, 0], [0.033, 0.008], [0.033, 0.106], [0.026, 0.118], [0.022, 0.115], [0, 0.115]], { sides: 12 }); // prettier-ignore
  },
];

/**
 * Builds one along the frame, about its middle: from `low` at its left end it rises to `high` at its right, its long sides falling in to the foot.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to.
 * @param {object} [o]
 * @param {number} [o.long=10] Metres. @param {number} [o.wide=1.1] Metres. @param {number} [o.low=0.42] Metres up. @param {number} [o.high=0.95] Metres up.
 * @param {number} [o.every=1.5] About how long a block is, metres. @param {number} [o.left] How many things lie on its upper half; one for every 3 m if not given.
 * @param {number} [o.paint=0x3b3c3f] The stone, sRGB hex. @param {number} [o.pick=0.5] 0 to 1: which one it is of many.
 */
export function stoneBench(
  faces,
  { long = 10, wide = 1.1, low = 0.42, high = 0.95, every = 1.5, left = Math.round(long / 3), paint = 0x3b3c3f, pick = 0.5 } = {},
) {
  const hash = createHash(Math.floor(pick * 9973)),
    many = Math.max(1, Math.round(long / every)),
    topAt = u => low + (high - low) * (u / long + 0.5),
    stone = C(paint);
  for (let i = 0; i < many; i++) {
    const ends = [i, i + 1].map((n, side) => -long / 2 + (long * n) / many + (side ? -JOINT : JOINT)),
      tone = 0.86 + 0.34 * hash(i, 1),
      sunk = 0.006 * (hash(i, 2) - 0.5); // no two were ever bedded quite alike
    block(
      faces,
      ends,
      wide - 0.008 * hash(i, 3),
      ends.map(u => topAt(u) + sunk),
      { stone: stone.map(value => value * tone), rubbed: stone.map(value => value * tone * 1.5 + 0.012) },
    );
  }
  faces.use(SURFACE.paint, BED, 0.6);
  faces.slab(
    [-long / 2 + 0.1, long / 2 - 0.1],
    [0, FOOT + 0.02],
    [-wide / 2 + DRAWN_IN + 0.08, wide / 2 - DRAWN_IN - 0.08],
    SIDE.all - SIDE.top,
  );
  for (let i = 0; i < left; i++) {
    const u = long * (0.04 + (0.42 * (i + hash(i, 5))) / left),
      kind = LEFT[Math.floor(hash(i, 6) * LEFT.length)];
    kind(faces, [u, topAt(u), (hash(i, 7) - 0.5) * (wide - 0.4)], n => hash(i, 7 + n));
  }
}
