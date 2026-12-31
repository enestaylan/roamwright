/**
 * Letters made of strokes: a name over a door, the number of a room, a word on a plinth. Painted flat or standing out as solid letters, in mixed case or capitals with
 * figures, marks and the accents of many tongues; the breadth of the stroke, the space between letters and how broad they run are told. Up close they are true
 * edges, with no picture to blur.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { letterRow } from 'roamwright/geometry/props/stroke-letters.js';
 *
 * letterRow(new GeometryBuilder(), { text: 'LIBRARY', high: 0.4, out: 0.04, of: 'iron', color: 0x2b2d30 }); // solid, on a wall
 * letterRow(new GeometryBuilder(), { text: 'Studio', capitals: false, high: 0.25 });
 * letterRow(new GeometryBuilder(), { text: 'OPEN', high: 0.3, out: 0.03, rim: 0.35, rimColor: 0xd8b25a, color: 0x8a1f1f }); // red letters edged with brass
 * letterRow(new GeometryBuilder(), { text: 'B-204', high: 0.05, stroke: 0.12, color: 0x1d3557 }); // painted, on a door's plate
 * ```
 *
 * @level part
 * @need a name over a door, a room's number, a word on a sign, a shop or a plinth
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { arcOf, paintedLine } from './painted-line.js';

const QUARTER = Math.PI / 2;

// An oval stretch, from one quarter turn to another counted from +x towards +y.
const oval = (x, y, wide, high, from = 0, to = 4) => {
  const points = arcOf(1, { from: from * QUARTER, to: to * QUARTER, each: 0.42 });
  return points.map(([a, b]) => [x + (a * wide) / 2, y + (b * high) / 2]);
};
const ring = points => Object.assign(points, { closed: true });
const ACCENT = 0.16; // how much further up an accent is, so that it is clear of a broad stroke
const DOT = 0.012; // half the length of a stroke that is a dot: the stroke's breadth makes it one

const roundO = () => ring(oval(0.36, 0.5, 0.72, 1)),
  cupU = [[0, 1], ...oval(0.31, 0.31, 0.62, 0.62, 2, 4), [0.62, 1]], // prettier-ignore
  openC = oval(0.37, 0.5, 0.74, 1, 0.5, 3.5),
  bentS = [...oval(0.29, 0.745, 0.54, 0.51, 0.35, 3), ...oval(0.29, 0.245, 0.58, 0.49, 1, -1.7)], // prettier-ignore
  hookedG = [...oval(0.37, 0.5, 0.74, 1, 0.5, 3.55), [0.7, 0.46], [0.42, 0.46]],
  stem = [[0, 0], [0, 1]], // prettier-ignore
  above = (x, wide) => [[x - wide, 1.17], [x + wide, 1.17]], // prettier-ignore
  cedilla = x => [[x, -0.02], [x + 0.03, -0.12], [x - 0.07, -0.19]]; // prettier-ignore

// The bowls and shoulders of the small letters share the same waist.
const waist = 0.7,
  bowl = ring(oval(0.27, waist / 2, 0.54, waist)),
  short = [[0, 0], [0, waist]], // prettier-ignore
  dot = [[-DOT, 0.98], [DOT, 0.98]], // prettier-ignore
  arch = (x, wide) => [[x, 0.41], ...oval(x + wide / 2, 0.41, wide, 0.58, 2, 0), [x + wide, 0]]; // prettier-ignore

// Each a breadth and its strokes, in heights of a capital: `[x, y]` from its left foot.
/* prettier-ignore */
const LETTERS = {
  A: [0.7, [[0, 0], [0.35, 1], [0.7, 0]], [[0.12, 0.33], [0.58, 0.33]]],
  B: [0.58, ring([[0, 0], [0, 1], ...oval(0.28, 0.755, 0.5, 0.49, 1, -1), [0, 0.51]]), [[0.24, 0.51], ...oval(0.3, 0.255, 0.56, 0.51, 1, -1), [0, 0]]],
  C: [0.68, openC], D: [0.66, ring([[0, 0], [0, 1], ...oval(0.26, 0.5, 0.8, 1, 1, -1)])],
  E: [0.52, [[0.52, 1], [0, 1], [0, 0], [0.52, 0]], [[0, 0.52], [0.45, 0.52]]], F: [0.5, [[0.5, 1], [0, 1], [0, 0]], [[0, 0.52], [0.43, 0.52]]],
  G: [0.71, hookedG], H: [0.64, stem, [[0.64, 0], [0.64, 1]], [[0, 0.52], [0.64, 0.52]]], I: [0, stem],
  J: [0.44, [[0.44, 1], ...oval(0.22, 0.24, 0.44, 0.48, 4, 2)]], K: [0.6, stem, [[0.58, 1], [0, 0.4]], [[0.2, 0.6], [0.6, 0]]],
  L: [0.48, [[0, 1], [0, 0], [0.48, 0]]], M: [0.78, [[0, 0], [0, 1], [0.39, 0.25], [0.78, 1], [0.78, 0]]],
  N: [0.64, [[0, 0], [0, 1], [0.64, 0], [0.64, 1]]], O: [0.72, roundO()],
  P: [0.56, [[0, 0], [0, 1], ...oval(0.29, 0.73, 0.54, 0.54, 1, -1), [0, 0.46]]], Q: [0.72, roundO(), [[0.44, 0.26], [0.72, -0.06]]],
  R: [0.6, [[0, 0], [0, 1], ...oval(0.29, 0.73, 0.54, 0.54, 1, -1), [0, 0.46]], [[0.3, 0.46], [0.6, 0]]], S: [0.58, bentS],
  T: [0.6, [[0, 1], [0.6, 1]], [[0.3, 1], [0.3, 0]]], U: [0.62, cupU], V: [0.68, [[0, 1], [0.34, 0], [0.68, 1]]],
  W: [0.96, [[0, 1], [0.24, 0], [0.48, 0.8], [0.72, 0], [0.96, 1]]], X: [0.62, [[0, 0], [0.62, 1]], [[0, 1], [0.62, 0]]],
  Y: [0.62, [[0, 1], [0.31, 0.46], [0.62, 1]], [[0.31, 0.46], [0.31, 0]]], Z: [0.58, [[0, 1], [0.58, 1], [0, 0], [0.58, 0]]],
  0: [0.56, ring(oval(0.28, 0.5, 0.56, 1))], 1: [0.24, [[0, 0.78], [0.24, 1], [0.24, 0]]],
  2: [0.54, [...oval(0.27, 0.73, 0.54, 0.54, 1.9, -0.35), [0, 0], [0.54, 0]]],
  3: [0.54, [...oval(0.26, 0.755, 0.48, 0.49, 1.8, -1)], [[0.24, 0.51], ...oval(0.27, 0.255, 0.54, 0.51, 1, -1.8)]],
  4: [0.6, [[0.44, 0], [0.44, 1], [0, 0.27], [0.6, 0.27]]], 5: [0.54, [[0.5, 1], [0.1, 1], [0.05, 0.56], ...oval(0.25, 0.31, 0.58, 0.62, 1.4, -1.7)]],
  6: [0.56, ring(oval(0.28, 0.31, 0.56, 0.62)), [...oval(0.42, 0.31, 0.84, 1.38, 2, 1)]], 7: [0.52, [[0, 1], [0.52, 1], [0.16, 0]]],
  8: [0.54, ring(oval(0.27, 0.755, 0.46, 0.49)), ring(oval(0.27, 0.255, 0.54, 0.51))],
  9: [0.56, ring(oval(0.28, 0.69, 0.56, 0.62)), [...oval(0.14, 0.69, 0.84, 1.38, 0, -1)]],
  '-': [0.3, [[0, 0.45], [0.3, 0.45]]], '.': [0.02, [[0.01 - DOT, 0.03], [0.01 + DOT, 0.03]]], ',': [0.05, [[0.04, 0.04], [0, -0.12]]],
  ':': [0.02, [[0.01 - DOT, 0.12], [0.01 + DOT, 0.12]], [[0.01 - DOT, 0.6], [0.01 + DOT, 0.6]]], '/': [0.4, [[0, -0.06], [0.4, 1.06]]],
  '’': [0.05, [[0.05, 1], [0, 0.8]]], "'": [0.02, [[0.01, 1], [0.01, 0.78]]], '"': [0.18, [[0.01, 1], [0.01, 0.78]], [[0.17, 1], [0.17, 0.78]]], '&': [0.7, [[0.7, 0], [0.12, 0.72], ...oval(0.28, 0.8, 0.32, 0.4, 2, -0.8), ...oval(0.26, 0.27, 0.52, 0.54, 1.4, 3.6), [0.66, 0.42]]],
  '+': [0.5, [[0, 0.45], [0.5, 0.45]], [[0.25, 0.2], [0.25, 0.7]]], '!': [0.02, [[0.01, 1], [0.01, 0.3]], [[0.01 - DOT, 0.03], [0.01 + DOT, 0.03]]],
  '>': [0.7, [[0, 0.45], [0.7, 0.45]], [[0.42, 0.75], [0.7, 0.45], [0.42, 0.15]]], '<': [0.7, [[0, 0.45], [0.7, 0.45]], [[0.28, 0.75], [0, 0.45], [0.28, 0.15]]],
  '?': [0.5, [...oval(0.25, 0.75, 0.5, 0.5, 2, -0.8), [0.25, 0.44], [0.25, 0.3]], [[0.25 - DOT, 0.03], [0.25 + DOT, 0.03]]],
  '®': [1, ring(oval(0.5, 0.5, 1, 1)), [[0.37, 0.25], [0.37, 0.75], ...oval(0.5, 0.62, 0.27, 0.26, 1, -1), [0.37, 0.49]], [[0.5, 0.49], [0.65, 0.25]]],
  a: [0.54, bowl, [[0.54, 0], [0.54, waist]]], b: [0.54, stem, bowl],
  c: [0.49, oval(0.27, 0.35, 0.54, waist, 0.42, 3.58)], d: [0.54, bowl, [[0.54, 0], [0.54, 1]]],
  e: [0.54, [[0.49, 0.12], ...oval(0.27, 0.35, 0.54, waist, -1, -4), [0, 0.35]]],
  f: [0.33, [[0.06, 0], ...oval(0.24, 0.82, 0.36, 0.36, 2, 0.7)], [[0, 0.66], [0.33, 0.66]]],
  g: [0.54, bowl, [[0.54, waist], ...oval(0.27, -0.06, 0.54, 0.5, 0, -1.7)]],
  h: [0.53, stem, arch(0, 0.53)], i: [0, short, dot], ı: [0, short],
  j: [0.2, [[0.2, waist], ...oval(0.02, -0.1, 0.36, 0.42, 0, -1)], [[0.2 - DOT, 0.98], [0.2 + DOT, 0.98]]],
  k: [0.5, stem, [[0, 0.21], [0.46, waist]], [[0.18, 0.4], [0.5, 0]]], l: [0, stem],
  m: [0.86, short, arch(0, 0.43), arch(0.43, 0.43)], n: [0.53, short, arch(0, 0.53)], o: [0.54, bowl],
  p: [0.54, bowl, [[0, -0.3], [0, waist]]], q: [0.54, bowl, [[0.54, -0.3], [0.54, waist]]],
  r: [0.32, short, oval(0.32, 0.34, 0.64, 0.72, 2, 1)], s: [0.44, bentS.map(([x, y]) => [x * 0.76, y * waist])],
  t: [0.31, [[0.05, 0.94], ...oval(0.23, 0.18, 0.36, 0.36, 2, 3.25)], [[0, 0.66], [0.3, 0.66]]],
  u: [0.53, [[0, waist], ...oval(0.265, 0.27, 0.53, 0.54, 2, 4), [0.53, waist]], [[0.53, 0.3], [0.53, 0]]],
  v: [0.54, [[0, waist], [0.27, 0], [0.54, waist]]], w: [0.84, [[0, waist], [0.21, 0], [0.42, 0.55], [0.63, 0], [0.84, waist]]],
  x: [0.52, [[0, 0], [0.52, waist]], [[0, waist], [0.52, 0]]],
  y: [0.54, [[0, waist], [0.27, 0]], [[0.54, waist], [0.15, -0.3]]],
  z: [0.48, [[0, waist], [0.48, waist], [0, 0], [0.48, 0]]],
  ' ': [0.2],
};

// What stands over or under a letter, by the mark that Unicode takes a letter apart into.
const MARKS = {
  '\u0308': x => [[[x - 0.15, 1.17], [x - 0.13, 1.17]], [[x + 0.13, 1.17], [x + 0.15, 1.17]]], // prettier-ignore
  '\u0307': x => [[[x - DOT, 1.17], [x + DOT, 1.17]]], // prettier-ignore
  '\u0306': x => [oval(x, 1.24, 0.28, 0.2, 2, 4)],
  '\u0327': x => [cedilla(x)],
  '\u0301': x => [[[x - 0.05, 1.11], [x + 0.08, 1.24]]], // prettier-ignore
  '\u0300': x => [[[x + 0.05, 1.11], [x - 0.08, 1.24]]], // prettier-ignore
  '\u0302': x => [[[x - 0.13, 1.1], [x, 1.23], [x + 0.13, 1.1]]], // prettier-ignore
  '\u0303': x => [above(x, 0.13)],
};

/**
 * The strokes of a row of letters, in heights of a capital, its left foot at 0.
 *
 * @param {string} text What it says; capitals by default. Set `capitals: false` to keep the written case.
 * @param {{ gap?: number, broad?: number, capitals?: boolean }} [run] The space between two letters, and how broad each runs beside its own breadth.
 * @returns {{ strokes: number[][][], wide: number }} Each stroke as its points, `closed` for a ring, and how long the row is.
 */
export function strokesOf(text, { gap = 0.3, broad = 1, capitals = true } = {}) {
  const strokes = [];
  let at = 0;
  const row = text.normalize('NFC');
  for (const written of capitals ? row.toUpperCase() : row) {
    const [letter, ...marks] = written.normalize('NFD'),
      known = LETTERS[letter];
    if (!known) throw new Error(`There is no letter "${written}" among the stroke letters.`);
    const [wide, ...own] = known,
      put = points => strokes.push(Object.assign(points.map(([x, y]) => [at + x * broad, y]), { closed: points.closed === true })); // prettier-ignore
    own.forEach(put);
    for (const mark of marks)
      MARKS[mark]?.((wide * broad) / 2).forEach(points =>
        strokes.push(
          Object.assign(
            points.map(([x, y]) => [at + x, y > 1 ? y + ACCENT : y]),
            { closed: false },
          ),
        ),
      );
    at += wide * broad + gap;
  }
  return { strokes, wide: Math.max(0, at - gap) };
}

// A stroke with its ends drawn out by half its breadth, so that it is square there and two that meet leave no notch. The row stands with the edges of its strokes,
// not their middles, on its lines.
function squared(points, half) {
  if (points.closed) return points;
  const drawn = ([ax, ay], [bx, by]) => {
    const long = Math.hypot(ax - bx, ay - by) || 1;
    return [ax + ((ax - bx) / long) * half, ay + ((ay - by) / long) * half];
  };
  return [drawn(points[0], points[1]), ...points.slice(1, -1), drawn(points.at(-1), points.at(-2))];
}

/**
 * Lays rows of letters out in metres, as `letterRow` draws them: for a part that sets something else along the strokes, such as bulbs or nails.
 *
 * @param {string} text What it says, its rows parted by `\n`.
 * @param {object} o As `letterRow` takes it.
 * @param {number} o.high Metres, of a capital. @param {number} [o.stroke=0.15] The breadth of a stroke beside it.
 * @param {number} [o.gap=0.3] Between two letters. @param {number} [o.broad=1] How broad they run. @param {number} [o.lead=1.6] From row to row.
 * @param {number | null} [o.fit] The longest a row may be, metres. @param {'left' | 'middle' | 'right'} [o.align='middle']
 * @param {boolean} [o.capitals=true] False keeps the written case.
 * @param {number} [o.extend=0] Extend an open stroke by this many capital heights at each end, before vertical compression.
 * @returns {{ strokes: { points: number[][], closed: boolean, trim?: number[] }[], high: number, wide: number, tall: number }} The middle lines of the
 *   strokes; `trim`, the lines a letter's body stands between; how high a capital came out, and how wide and tall the whole is.
 */
export function layLetters(
  text,
  { high: asked, stroke = 0.15, gap = 0.3, broad = 1, lead = 1.6, fit = null, align = 'middle', extend = 0, capitals = true },
) {
  const rows = text.split('\n').map(row => strokesOf(row, { gap, broad, capitals })),
    longest = Math.max(...rows.map(row => row.wide)),
    high = Math.min(asked, fit && longest ? fit / (longest + stroke) : Infinity),
    strokes = rows.flatMap(({ strokes: own, wide }, i) => {
      const left = align === 'left' ? 0 : align === 'right' ? -wide : -wide / 2,
        foot = (rows.length - 1 - i) * lead;
      return own.map(points => ({
        points: (extend ? squared(points, extend) : points).map(([x, y]) => [
          (left + x) * high,
          (foot + stroke / 2 + y * (1 - stroke)) * high,
        ]),
        closed: points.closed,
        // an accent over it or a tail under it is not cut off
        ...(points.every(([, y]) => y >= 0 && y <= 1) && { trim: [foot * high, (foot + 1) * high] }),
      }));
    });
  return { strokes, high, wide: longest * high, tall: ((rows.length - 1) * lead + 1) * high };
}

/**
 * A row of letters, or several with `\n` between them. Its joint is the middle of the lowest row's foot, or its left or right end by `align`. With a `rim` they
 * have an edge of another colour: letters cut from two sheets, or a painted outline.
 */
export const letterRow = definePart(
  'letterRow',
  {
    text: ['A'],
    capitals: [true], // false preserves small letters
    high: [0.2, 0.005, 40, 'm'], // of a capital
    stroke: [0.15, 0.02, 0.4, 'times'], // the breadth of a stroke, beside the height
    gap: [0.3, 0, 3, 'times'], // between two letters
    broad: [1, 0.4, 2.5, 'times'],
    lead: [1.6, 1, 4, 'times'], // from one row to the next
    fit: [null, 0.01, 200, 'm'], // the longest a row may be: a longer one is written smaller
    align: ['middle'], // or 'left', 'right'
    out: [0, 0, 3, 'm'], // how far they stand out of what they are on; 0 is paint
    over: [0.0015, 0, 0.5, 'm'], // how far paint lies off it, so that it is seen
    rim: [0, 0, 0.8, 'times'], // how much of a stroke's breadth its edge takes, both sides together
    rimColor: [0xc9a050],
    of: ['cloth'],
    color: [0x202224],
    lies: [false], // on its back, to be read from the side its +z looks to: on a slab, a step, a floor
  },
  (into, own) => {
    const { text, stroke, out, over, rim, rimColor, of, color, lies } = own,
      { strokes, high, wide, tall } = layLetters(text, { ...own, extend: stroke / 2 }),
      placed = lies ? { ...own, at: standAt(own, [0, 0, 0]).at.multiply(new Matrix4().makeRotationX(-Math.PI / 2)) } : own;
    within(into, of, placed, builder => {
      const draw = (paths, breadth, depth, solid, tint) => {
        const colour = C(tint);
        for (const { points, closed, trim } of paths)
          paintedLine(builder, points, { wide: breadth * high, closed, trim, over: depth, solid }, colour);
      };
      draw(strokes, stroke, out || over, out > 0, rim ? rimColor : color);
      if (rim) {
        const inner = stroke * (1 - rim);
        draw(layLetters(text, { ...own, extend: inner / 2 }).strokes, inner, (out || over) + Math.max(0.0015, high * 0.004), false, color);
      }
    });
    return { top: standAt(placed, [0, tall, 0], wide) };
  },
);
