/**
 * Stands books on a shelf, each unlike the next (`shelveBooks`): told, where the room has a painter for its goods, and else as solids.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { layBooks } from 'roamwright/geometry/props/shelf-books.js';
 *
 * layBooks(new GeometryBuilder(), {}, { from: -0.4, to: 0.4, front: 0.12, deep: 0.17, high: 0.31, labels: 0.8, seed: 5 });
 * ```
 *
 * @level part
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { C } from '../builder/primitives.js';
import { within } from './craft.js';
import { BOOK_CLOTHS, booksOf, clothsOf, shelveBooks } from './shelved-books.js';
import { tellBooks } from './stock-rows.js';
import { timber } from './timber.js';

const PAGES = C(0xd8d0ba),
  LABEL = { color: C(0xefece2), low: 0.014, high: 0.034, wide: 0.026 },
  PIECE = 1.1, // metres of a long shelf that are filled at once
  OF_FAR = 5; // books that are one block where nobody sees them singly

function draw(into, own, shelf, { x: left, front, deep, colors, seed }) {
  const cloths = clothsOf(colors),
    detail = own.detail ?? 0,
    chance = mulberry32(seed),
    books = booksOf(shelf);
  within(into, 'cloth', own, builder => {
    const lay = (from, to, shape, color) => timber(builder, from, to, { ease: 0, step: Infinity, end: 1, ...shape }, color);
    if (detail > 1) {
      for (let i = 0; i < books.length; i += OF_FAR) {
        const some = books.slice(i, i + OF_FAR).filter(({ lies }) => !lies);
        if (!some.length) continue;
        const [first, last] = [some[0], some.at(-1)],
          wide = last.x + last.wide - first.x,
          x = left + first.x + wide / 2,
          high = some.reduce((sum, book) => sum + book.high, 0) / some.length;
        lay([x, 0, front - deep / 2], [x, high, front - deep / 2], { wide, thick: deep }, cloths[first.cloth]);
      }
      return;
    }
    for (const { x, y, wide, high, lean, lies, cloth, labelled } of books) {
      const back = deep * (0.86 + 0.14 * chance()),
        middle = left + x + wide / 2,
        z = front - 0.006 * chance() - back / 2;
      if (lies) {
        lay([middle, y, z], [middle, y + high * 0.96, z], { wide, thick: back, end: 1 }, cloths[cloth]);
        continue;
      }
      const foot = (Math.abs(lean) * wide) / 2; // a leaning book stands on one corner
      lay([middle, foot, z], [middle - lean * high, high, z], { wide: wide - 0.0006, thick: back, end: PAGES }, cloths[cloth]);
      if (!labelled || detail) continue;
      const [low, top] = [LABEL.low, LABEL.low + LABEL.high];
      lay(
        [middle - lean * low, low, z + back / 2],
        [middle - lean * top, top, z + back / 2],
        { wide: Math.min(wide * 0.94, LABEL.wide), thick: 0.0016 },
        LABEL.color,
      );
    }
  });
}

/**
 * Fills a stretch of a shelf.
 *
 * @param {object} into A table of builders, one that `gatherStock` made ready where somebody paints the goods; or one builder.
 * @param {{ at?: Matrix4 | null, detail?: number }} own What the part was told: the frame it stands in, and how finely.
 * @param {object} o
 * @param {number} o.from Its left end, metres along x, and @param {number} o.to its right.
 * @param {number} [o.y=0] How high the board is.
 * @param {number} o.front Where their backs stand, metres along z.
 * @param {number} [o.deep=0.17] How far they reach behind that.
 * @param {number} [o.high=0.31] The room over the board.
 * @param {number} [o.full=1] The share of it they fill, up and down from shelf to shelf.
 * @param {number} [o.labels=0] The share of them with a call label.
 * @param {boolean} [o.isBound=false] They are thick works of many volumes, as on reference shelves.
 * @param {number[]} [o.colors=BOOK_CLOTHS] Of their covers, 0xrrggbb.
 * @param {number} [o.gloss=0.3] How smooth those are.
 * @param {number} [o.lit] How much light of its own the case throws on them.
 * @param {number} [o.seed=1]
 * @returns {number} How many metres of it they take.
 */
export function layBooks(
  into,
  own,
  {
    from,
    to,
    y = 0,
    front,
    deep = 0.17,
    high = 0.31,
    full = 1,
    labels = 0,
    isBound = false,
    colors = BOOK_CLOTHS,
    gloss = 0.3,
    lit,
    seed = 1,
  },
) {
  const spread = Math.min(full, 1 - full),
    long = (to - from) * (full + spread * (2 * mulberry32(seed + 77)() - 1)),
    pieces = Math.max(1, Math.ceil(long / PIECE));
  if (long < 0.05) return 0;
  let taken = 0;
  for (let i = 0; i < pieces; i++) {
    const isLast = i === pieces - 1,
      shelf = shelveBooks({
        wide: long - taken < PIECE || isLast ? Math.min(long - taken, 1.3) : PIECE,
        high,
        labels,
        isBound,
        isLast,
        seed: seed + i * 7,
      }),
      x = from + taken;
    if (into.stock) tellBooks(into, own, { books: shelf, deep, colors, gloss, lit, place: new Matrix4().makeTranslation(x, y, front) });
    else draw(into, own.at || y ? { ...own, at: lifted(own.at, y) } : own, shelf, { x, front, deep, colors, seed: seed + i });
    taken += shelf.wide + 0.0008;
    if (long - taken < 0.05) break;
  }
  return taken;
}

function lifted(at, y) {
  const up = new Matrix4().makeTranslation(0, y, 0);
  return at ? up.premultiply(at) : up;
}
