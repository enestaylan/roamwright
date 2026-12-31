/**
 * A printed surface of a town's faces: a roll-up banner's sheet, a cloth hung between two poles, the front of a table's cloth, a notice on its post. It has a ground, bands of colour, simple
 * shapes for a picture, words, and lines of small print; and it lies on any surface that is told, flat, leaning or hollowed by the wind. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layPrint } from 'roamwright/geometry/towns/printed-face.js';
 *
 * const faces = new CityFaces();
 * faces.place({ x: 0, y: 1, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
 * layPrint(faces, {
 *   ground: 0xf2f1ec,
 *   bands: [{ from: 0, to: 0.2, colour: 0x24507a }],
 *   shapes: [{ disc: [0.5, 0.55, 0.3], colour: 0xe0a626 }],
 *   words: [{ text: 'CHESS SOCIETY', at: 0.85, high: 0.07 }, { text: 'JOIN US', at: 0.08, high: 0.05, colour: 0xffffff }],
 *   lines: [{ from: 0.24, to: 0.34, count: 4 }],
 * }, { wide: 0.85, high: 2 });
 * ```
 *
 * @level part
 * @need a poster, a banner's print, a notice or a name on a cloth, with words of my own
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { layPlate } from '../builder/city-soft.js';
import { SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { layWriting, textWidth } from './sign-letters.js';

/**
 * What is printed. Heights and places are shares of the sheet, 0 to 1 from its lower left, unless metres are named.
 * @typedef {object} Print
 * @property {number} [ground=0xf2f1ec] Its paper or cloth, sRGB.
 * @property {{ from: number, to: number, colour: number, slant?: number }[]} [bands] Right across, from one height to another; `slant` how much higher it lies at the right.
 * @property {({ disc: number[], colour: number, over?: number } | { points: number[][], colour: number, over?: number })[]} [shapes] A picture's: a `disc` `[x, y, radius]`, its radius a share of the breadth, or a shape of three
 *   `points` or more that bulges everywhere; `over` how many others it lies on.
 * @property {{ text: string, at: number, high: number, colour?: number, align?: 'middle' | 'left', x?: number, pen?: number, upward?: boolean, round?: { x?: number, radius: number, under?: boolean } }[]} [words] Capitals and digits (sign-letters.js): `at` the height of their
 *   foot, `high` how high a letter is, metres; written smaller where the sheet is too narrow; `x` where they begin if they stand `left`. For `upward` writing the line reads from bottom to top, centred at `at`, and `x` sets its baseline across the sheet.
 *   `round` a middle at `x` (0.5) and `at`, on a ring whose letters stand on `radius`, a share of the breadth: over its top, or `under` it with their heads to the middle.
 * @property {{ from: number, to: number, count: number, colour?: number, x?: number[] }[]} [lines] Small print nobody reads from where one stands: so many lines between two heights, `x` from and to.
 */

/**
 * The surface it lies on.
 * @typedef {object} PrintPlace
 * @property {number} wide Metres. @property {number} high Metres.
 * @property {(x: number, y: number) => number[]} [at] Where a point lies, `[u, v, out]` in the frame, from metres to the right of its middle and up from its foot; if not given it is upright and flat.
 * @property {number[]} [pieces=[1, 1]] Of how many flat pieces a bent one is laid, across and up.
 * @property {boolean} [cloth=false] Of cloth and not of paper. @property {number} [wear=0.15] 0 to 1.
 * @property {number | null} [back=null] The colour of its other side, sRGB; none if nobody comes to see it.
 * @property {number} [layer=0.0022] Metres from one ink to the next over it: more on a great banner that is seen from across a hall, or its inks would flicker.
 */

const LAYER = 0.0022, // metres from one ink to the next over it: far enough apart to be told from across a square
  INK = 0x22262c,
  MARGIN = 0.84; // of the breadth that words may fill

// The surface as flat pieces, on which everything printed lies in step: a point of the sheet and how high over it, as a point of the frame.
function sheetOf({ wide, high, at = (x, y) => [x, y, 0], pieces: [across, up] = [1, 1] }) {
  const nodes = Array.from({ length: up + 1 }, (_, j) => Array.from({ length: across + 1 }, (__, i) => at(((i / across) - 0.5) * wide, (j / up) * high))); // prettier-ignore
  return (x, y, lift = 0) => {
    const u = Math.max(0, Math.min(1, x / wide + 0.5)) * across,
      v = Math.max(0, Math.min(1, y / high)) * up,
      [i, j] = [Math.min(across - 1, Math.floor(u)), Math.min(up - 1, Math.floor(v))],
      [s, t] = [u - i, v - j],
      [a, b, c, d] = [nodes[j][i], nodes[j][i + 1], nodes[j + 1][i], nodes[j + 1][i + 1]],
      along = b.map((n, k) => n - a[k]),
      rise = c.map((n, k) => n - a[k]),
      out = [along[1] * rise[2] - along[2] * rise[1], along[2] * rise[0] - along[0] * rise[2], along[0] * rise[1] - along[1] * rise[0]],
      long = Math.hypot(...out) || 1;
    return a.map((n, k) => (n * (1 - s) + b[k] * s) * (1 - t) + (c[k] * (1 - s) + d[k] * s) * t + (out[k] / long) * lift);
  };
}

// The places between two where a bent sheet has an edge of its pieces, both ends among them.
const cuts = (from, to, whole, count) => [
  from,
  ...Array.from({ length: count - 1 }, (_, i) => ((i + 1) / count) * whole).filter(at => at > from + 1e-4 && at < to - 1e-4),
  to,
];

/**
 * Prints one.
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame set.
 * @param {Print} print
 * @param {PrintPlace} place
 */
export function layPrint(faces, { ground = 0xf2f1ec, bands = [], shapes = [], words = [], lines = [] }, place) {
  const { wide, high, pieces: [across, up] = [1, 1], cloth = false, wear = 0.15, back = null, layer = LAYER } = place,
    on = sheetOf(place),
    ink = (colour, by = wear) => faces.use(cloth ? SURFACE.cloth : SURFACE.paint, C(colour), by);
  function area([x0, x1], [y0, y1], lift, { slant = 0, isBack = false } = {}) {
    const columns = cuts(x0 + wide / 2, x1 + wide / 2, wide, across).map(x => x - wide / 2),
      rows = cuts(y0, y1, high, up),
      put = (x, y) => on(x, Math.min(high, y + slant * (x / wide)), lift);
    for (let i = 0; i + 1 < columns.length; i++)
      for (let j = 0; j + 1 < rows.length; j++) {
        const [a, b] = isBack ? [columns[i + 1], columns[i]] : [columns[i], columns[i + 1]];
        faces.face([put(a, rows[j]), put(b, rows[j]), put(a, rows[j + 1]), put(b, rows[j + 1])], [[a, rows[j]], [b, rows[j]], [a, rows[j + 1]], [b, rows[j + 1]]]); // prettier-ignore
      }
  }
  const half = wide / 2;
  ink(ground);
  area([-half, half], [0, high], 0);
  if (back !== null) {
    ink(back);
    area([-half, half], [0, high], -0.0015, { isBack: true });
  }
  bands.forEach(({ from, to, colour, slant = 0 }, i) => {
    ink(colour);
    area([-half, half], [from * high, to * high], layer * (1 + (i % 2)), { slant: slant * high });
  });
  for (const { disc, points, colour, over = 0 } of shapes) {
    ink(colour);
    const rim = disc
      ? Array.from({ length: 24 }, (_, i) => [(disc[0] - 0.5) * wide + Math.cos((i / 12) * Math.PI) * disc[2] * wide, disc[1] * high + Math.sin((i / 12) * Math.PI) * disc[2] * wide])
      : points.map(([x, y]) => [(x - 0.5) * wide, y * high]); // prettier-ignore
    layPlate(
      faces,
      rim.map(([x, y]) => on(x, y, layer * (2.6 + Number(over) * 0.8))),
    );
  }
  // letters on a ring, each stroke's corners turned about its middle
  function writeRound({ text, at, letter, colour, pen, x = 0.5, radius, under = false }) {
    const foot = radius * wide,
      size = Math.min(letter, (foot * Math.PI * 0.94) / textWidth(text)),
      put = ([u, v]) => {
        const angle = (under ? Math.PI : 0) + ((under ? -1 : 1) * u) / foot,
          far = under ? foot - v : foot + v;
        return on((x - 0.5) * wide + Math.sin(angle) * far, at * high + Math.cos(angle) * far, layer * 6);
      };
    ink(colour, wear * 0.5);
    layWriting({ face: corners => faces.face(corners.map(put)) }, text, {
      u: (-textWidth(text) * size) / 2,
      v: 0,
      high: size,
      out: 0,
      pen,
      steps: 6,
    });
  }
  const random = mulberry32(Math.round(wide * 1000 + high * 77) + lines.length);
  for (const { from, to, count, colour = INK, x = [0.12, 0.88] } of lines) {
    const each = ((to - from) * high) / count;
    ink(colour);
    for (let i = 0; i < count; i++) {
      const foot = to * high - (i + 0.75) * each,
        end = i + 1 === count ? 0.35 + 0.4 * random() : 0.86 + 0.14 * random();
      // words of uneven length
      for (let at = 0; at < end; ) {
        const long = Math.min(end - at, 0.06 + 0.13 * random()),
          [a, b] = [at, at + long].map(share => (x[0] + (x[1] - x[0]) * share - 0.5) * wide);
        faces.face([on(a, foot, layer * 3.2), on(b, foot, layer * 3.2), on(a, foot + each * 0.42, layer * 3.2), on(b, foot + each * 0.42, layer * 3.2)]);
        at += long + 0.018;
      }
    }
  } // prettier-ignore
  for (const {
    text,
    at,
    high: letter,
    colour = INK,
    align = 'middle',
    upward = false,
    x = upward ? undefined : 0.08,
    pen = 0.2,
    round = null,
  } of words) {
    if (round) {
      writeRound({ text, at, letter, colour, pen, ...round });
      continue;
    }
    const left = !upward && align === 'left',
      room = upward ? high * 2 * Math.min(at, 1 - at) * MARGIN : left ? wide * (1 - x - (1 - MARGIN) / 2) : wide * MARGIN,
      size = Math.min(letter, room / textWidth(text)),
      // a letter's stroke is one flat piece: over a hollow cloth it lies far enough out not to dip into it
      lift = layer * 4 + (across + up > 2 ? 0.007 : 0),
      baseline = x === undefined ? size / 2 : (x - 0.5) * wide,
      flat = { face: corners => faces.face(corners.map(([u, v]) => (upward ? on(baseline - v, at * high + u, lift) : on(u, v, lift)))) };
    ink(colour, wear * 0.5);
    layWriting(flat, text, {
      u: left ? (x - 0.5) * wide : (-textWidth(text) * size) / 2,
      v: upward ? 0 : at * high,
      high: size,
      out: 0,
      pen,
      steps: 6,
    });
  }
}
