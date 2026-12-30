/**
 * The poster of a study, as it hangs in the halls of a faculty: a band with its title and who made it, columns of small print under headings, a graph with its curves, a chart of bars,
 * a drawing of what was built. `drawnSheet` (drawn-sheet.js) shows it as `study`; its title is one of the sheet's `titles`.
 *
 * ```js
 * import { drawStudy } from 'roamwright/geometry/props/drawn-study.js';
 *
 * const drawn = [], // here a pen that only keeps what it is told; `drawnSheet` hands out one that draws
 *   keep = (...told) => drawn.push(told),
 *   pen = { line: keep, patch: keep, write: keep, layer: keep };
 * const inks = [[0.05, 0.06, 0.08], [0.1, 0.3, 0.6]];
 * drawStudy(pen, inks, Math.random, { ratio: 0.75, high: 1.2, title: 'Light in thin glass' });
 * ```
 *
 * @level part
 * @need a printed study for a corridor of a faculty, a fair or a laboratory
 * @module
 */
import { strokesOf } from './stroke-letters.js';

const BAND = 0.86, // where the title's band begins, a share of its height
  RUN = { gap: 0.3 },
  TITLE = 0.046, // the title's letters, a share of its height
  BROAD = 0.86; // the most of its breadth the title takes

const block = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; // prettier-ignore

function titleOn(pen, title, ratio, sheetHigh, ink) {
  const row = strokesOf(title, RUN),
    high = Math.min(TITLE, (BROAD * ratio) / Math.max(0.1, row.wide)),
    strokes = row.strokes.map(points =>
      Object.assign(
        points.map(([x, y]) => [0.5 + ((x - row.wide / 2) * high) / ratio, 0.935 - high / 2 + y * high]),
        { closed: points.closed },
      ),
    );
  pen.write(strokes, ink, high * sheetHigh * 0.16);
}

const BLOCKS = {
  words(pen, [u0, v0, u1, v1], [ink], chance) {
    for (let v = v1; v > v0; v -= 0.0125) pen.line([[u0, v], [u0 + (u1 - u0) * (chance() < 0.16 ? 0.35 + 0.4 * chance() : 0.94 + 0.06 * chance()), v]], ink, 0.0016); // prettier-ignore
  },
  graph(pen, [u0, v0, u1, v1], inks, chance) {
    pen.layer(1);
    pen.line([[u0, v1], [u0, v0], [u1, v0]], inks[0], 0.0022); // prettier-ignore
    for (let k = 0; k < 3; k++) {
      const [bend, rise, wave] = [0.6 + 2 * chance(), 0.4 + 0.5 * chance(), 4 + 8 * chance()],
        line = Array.from({ length: 13 }, (_, i) => {
          const s = i / 12;
          return [u0 + (u1 - u0) * s, v0 + (v1 - v0) * (0.06 + rise * s ** bend + 0.05 * Math.sin(s * wave))];
        });
      pen.layer(k + 2); // the curves cross
      pen.line(line, inks[k + 1] ?? inks[1], 0.0032);
    }
  },
  bars(pen, [u0, v0, u1, v1], inks, chance) {
    const count = 6,
      each = (u1 - u0) / count;
    pen.layer(1);
    for (let i = 0; i < count; i++) pen.patch(block(u0 + each * (i + 0.12), v0, u0 + each * (i + 0.88), v0 + (v1 - v0) * (0.25 + 0.7 * chance())), inks[1 + (i % 2) * 2] ?? inks[1]); // prettier-ignore
    pen.layer(2);
    pen.line([[u0, v0], [u1, v0]], inks[0], 0.0022); // prettier-ignore
  },
  // boxes and the lines from one to the next, what a machine or a program is made of
  parts(pen, [u0, v0, u1, v1], inks, chance) {
    pen.layer(1);
    pen.patch(block(u0, v0, u1, v1), inks[4] ?? [0.8, 0.83, 0.86]);
    const [wide, high] = [u1 - u0, v1 - v0],
      middles = Array.from({ length: 6 }, (_, i) => [
        u0 + wide * (0.18 + 0.32 * (i % 3) + 0.04 * chance()),
        v0 + high * (i < 3 ? 0.72 : 0.28) + 0.01 * chance(),
      ]);
    pen.layer(2);
    for (const [from, to] of [[0, 1], [1, 2], [2, 5], [5, 4], [4, 3], [1, 4]]) pen.line([middles[from], middles[to]], inks[0], 0.0024); // prettier-ignore
    pen.layer(3);
    middles.forEach(([u, v], i) => pen.patch(block(u - wide * 0.1, v - high * 0.13, u + wide * 0.1, v + high * 0.13), inks[1 + (i % 3)] ?? inks[1])); // prettier-ignore
  },
};

/**
 * Draws it.
 * @param {object} pen As `drawnSheet` hands it to what a sheet shows: `line`, `write`, `patch` and `layer`, places as shares of the sheet. @param {number[][]} inks The first the print's, linear.
 * @param {() => number} chance @param {{ ratio: number, high: number, title?: string }} shape Its breadth to its height, its height, metres, and what is written over it.
 */
export function drawStudy(pen, inks, chance, { ratio, high, title }) {
  const band = inks[1 + Math.floor(chance() * (inks.length - 1))] ?? inks[0],
    pale = [0.86, 0.86, 0.84],
    columns = ratio > 1 ? 4 : 3,
    kinds = ['graph', 'parts', 'bars', 'graph', 'parts'];
  pen.layer(1);
  pen.patch(block(0, BAND, 1, 1), band);
  pen.layer(2);
  if (title) titleOn(pen, title, ratio, high, pale);
  pen.line([[0.3, 0.885], [0.7, 0.885]], pale, 0.003); // prettier-ignore
  let kind = Math.floor(chance() * kinds.length);
  for (let i = 0; i < columns; i++) {
    const wide = 0.92 / columns,
      [left, right] = [0.04 + wide * i + 0.012, 0.04 + wide * (i + 1) - 0.012];
    for (let top = 0.835; top > 0.12; ) {
      const words = 0.05 + 0.06 * chance(),
        shown = 0.12 + 0.05 * chance();
      pen.layer(1);
      pen.patch(block(left, top - 0.016, left + (right - left) * (0.4 + 0.3 * chance()), top - 0.004), band);
      BLOCKS.words(pen, [left, Math.max(0.05, top - 0.03 - words), right, top - 0.03], inks, chance);
      top -= words + 0.05;
      if (top - shown < 0.05) break;
      BLOCKS[kinds[kind++ % kinds.length]](pen, [left, top - shown, right, top], inks, chance);
      top -= shown + 0.022;
    }
  }
}
