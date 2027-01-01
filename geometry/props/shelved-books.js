/**
 * The books on one shelf as data: each of its own cloth, breadth and height, white call labels at the foot of their backs, sets of one binding among them, a gap where one is out, the last ones
 * leaning, a few lying flat, or a bookend. They are cut out of a few long rows made once (`bookTapes`), so that a hall of many thousand books costs a handful of numbers a shelf. Who draws them
 * reads the same rows: `shelfBooks` as solids, `rendering/props/book-rows.js` on the card. Worker-safe.
 *
 * ```js
 * import { booksOf, shelveBooks } from 'roamwright/geometry/props/shelved-books.js';
 *
 * const shelf = shelveBooks({ wide: 0.8, high: 0.31, seed: 4, labels: 0.8 });
 * booksOf(shelf).map(({ x, wide, high, lean, cloth }) => [x, wide, high, lean, cloth]); // from the left end to the right
 * ```
 *
 * @level matter
 * @need shelves of a library or a bookshop whose books are all different
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { C } from '../builder/primitives.js';

/** How the long rows are made: how `many`, how many `bound` ones among them hold thick works of many volumes, how `long` each is, metres, how many `cloths` a shelf's colours are spread over, and the breadth of a `bin` in which at most one book ends. */
export const BOOK_TAPES = Object.freeze({ many: 32, bound: 6, long: 2.4, cloths: 64, bins: 256 });

/** Bindings of a university's library today: nearly half white or pale, the rest of every colour, most of them faded. */
export const BOOK_CLOTHS = Object.freeze([
  0xf1efe8, 0xe6e0d0, 0xd9ceb4, 0xeceae6, 0xe4ddbe, 0xcbbf9f, 0xdcdedd, 0xe9e2c8, 0xb9bba4, 0xc6cdd2, // paper, cream and buckram
  0x26282b, 0x5a5f63, 0x8c8f8d, 0x2f4470, 0x3f6ea6, 0x86a9be, 0xa8362f, 0xc4604a, 0x6e2c2e, 0x35604b, 0x90a06f, 0x2f8288, 0xd8c063, 0xc98242, 0x6a5876,
]); // prettier-ignore

const TALL = 0.31, // metres: no book is higher
  LONGEST = 1.3; // metres of one shelf that are cut out of a row in one piece

// One long row, from its left end: works in one or in several volumes, and here and there a place where one is out.
function tapeOf(k) {
  const chance = mulberry32(k * 7919 + 17),
    isBound = k >= BOOK_TAPES.many - BOOK_TAPES.bound, // the last of them: dictionaries, laws and collected works
    books = [];
  let x = 0;
  while (x < BOOK_TAPES.long && books.length < 254) {
    if (books.length && chance() < 0.035) {
      const wide = 0.016 + 0.04 * chance();
      books.push({ x0: x, x1: x + wide, high: 0, cloth: 0, label: 0, print: 0 });
      x += wide;
      continue;
    }
    const isSet = chance() < (isBound ? 0.85 : 0.05),
      many = isSet ? 3 + Math.floor(chance() * (isBound ? 11 : 4)) : chance() < 0.12 ? 2 : 1,
      wide = isBound ? 0.03 + 0.032 * chance() : 0.0112 + 0.03 * chance() ** 1.9,
      high = isBound || chance() < 0.12 ? 0.262 + 0.046 * chance() : 0.186 + 0.062 * chance(),
      cloth = Math.floor(chance() * BOOK_TAPES.cloths),
      print = chance(),
      label = chance();
    for (let i = 0; i < many && x < BOOK_TAPES.long; i++) {
      const broad = wide * (isSet ? 0.9 + 0.2 * chance() : 1);
      books.push({ x0: x, x1: x + broad, high: high + (isSet ? 0 : 0.002 * chance()), cloth, label: isSet ? label : chance(), print });
      x += broad;
    }
  }
  return books;
}

let tapes = null;

/**
 * The long rows, the same on every page and in every worker.
 *
 * @returns {{ x0: number, x1: number, high: number, cloth: number, label: number, print: number }[][]} Each book's two sides and its height, metres, none where one is out; which of the shelf's
 *   cloths it has; `label`, below a shelf's share of labelled ones where it has a call label; `print`, 0 to 1, how its back is printed.
 */
export const bookTapes = () => (tapes ??= Array.from({ length: BOOK_TAPES.many }, (_, k) => tapeOf(k)));

/**
 * A shelf's colours spread over the cloths of its books, no two quite of one shade.
 *
 * @param {number[]} [colors=BOOK_CLOTHS] 0xrrggbb.
 * @returns {number[][]} `[r, g, b]` for each of the `cloths` of {@link BOOK_TAPES}, linear.
 */
export function clothsOf(colors = BOOK_CLOTHS) {
  const chance = mulberry32(colors.length * 31 + 5);
  return Array.from({ length: BOOK_TAPES.cloths }, (_, i) => {
    const tone = 0.84 + 0.28 * chance();
    return C(colors[Math.floor((i * colors.length) / BOOK_TAPES.cloths)]).map(value => Math.min(0.95, value * tone)); // a board and a cover are up to a twentieth brighter in places (timber.js)
  });
}

/**
 * One shelf of books, told in a few numbers: a piece of a long row, whose last books may lean against the others or give way to a pile that lies flat.
 *
 * @typedef {object} ShelvedBooks
 * @property {number} tape Which of the long rows, and `start`, metres along it at which the shelf begins.
 * @property {number} start
 * @property {number} up Metres of books that stand upright, from the shelf's left end.
 * @property {number} lean Metres the leaning ones after them go to the left for each metre they rise; 0 for none; less than 0, minus as many as lie flat instead.
 * @property {number} jump Metres the foot of the first leaning one stands past the last upright one, or the breadth of the pile.
 * @property {number} end Metres of the row that are used, the leaning ones too.
 * @property {number} wide What they take of the shelf, metres, and `high`, over which none of them reaches.
 * @property {number} high
 * @property {number} labels The share of them with a call label.
 * @property {boolean} held Whether a bookend stands behind the last one.
 */

/**
 * Fills a shelf.
 *
 * @param {object} o
 * @param {number} o.wide Its length, metres, 1.3 at the most.
 * @param {number} [o.high=0.31] The room over it.
 * @param {number} [o.labels=0] The share of its books that bear a call label.
 * @param {boolean} [o.isBound=false] It holds thick works of many volumes, as reference shelves do.
 * @param {boolean} [o.isLast=true] Whether it ends here: then its last books may lean or lie.
 * @param {number} [o.seed=1]
 * @returns {ShelvedBooks}
 */
export function shelveBooks({ wide, high = TALL, labels = 0, isBound = false, isLast = true, seed = 1 }) {
  if (!(wide > 0 && wide <= LONGEST)) throw new RangeError(`A shelf of books is up to ${LONGEST} m long, not ${wide}.`);
  const chance = mulberry32(seed * 131 + 3),
    { many, bound } = BOOK_TAPES,
    tape = isBound ? many - bound + Math.floor(chance() * bound) : Math.floor(chance() * (many - bound)),
    books = bookTapes()[tape],
    room = Math.min(TALL, high),
    from = Math.floor(chance() * books.findIndex(({ x1 }) => x1 > BOOK_TAPES.long - LONGEST - 0.06)),
    first = books[from].high ? from : from + 1,
    start = books[first].x0,
    sort = isLast && wide > 0.25 ? chance() : 1,
    lying = sort < 0.07 ? 2 + Math.floor(chance() * 3) : 0,
    lean = sort >= 0.07 && sort < 0.4 ? 0.1 + 0.22 * chance() : 0,
    jump = lying ? 0.2 + 0.05 * chance() : 0,
    space = wide - (lying ? jump + 0.012 : lean * room); // for what stands
  let last = first;
  while (last + 1 < books.length && books[last + 1].x1 - start <= space) last++;
  while (last > first && !books[last].high) last--;
  const end = books[last].x1 - start,
    leaning = lean ? Math.min(last - first, 1 + Math.floor(chance() * 4)) : 0;
  let stood = last - leaning;
  while (stood > first && !books[stood].high) stood--;
  const up = leaning ? books[stood].x1 - start : end,
    next = books.slice(stood + 1, last + 1).find(book => book.high),
    foot = leaning ? lean * Math.min(books[stood].high, next.high, room) : jump;
  return {
    ...{ tape, start, up, end, labels, high: room },
    lean: lying ? -lying : leaning ? lean : 0,
    jump: foot,
    wide: lying ? end + 0.006 + jump : end + (leaning ? foot : 0),
    held: isLast && !lying && !leaning && chance() < 0.6,
  };
}

/** Metres one book of a pile is thick. */
export const LYING = 0.034;

/**
 * The books of a shelf one by one.
 *
 * @param {ShelvedBooks} shelf
 * @returns {{ x: number, y: number, wide: number, high: number, lean: number, lies: boolean, cloth: number, labelled: boolean, print: number }[]} `x` is the left side of its foot from the shelf's
 *   left end, metres; one that `lies` is `wide` along the shelf and `high` through its pages; `cloth` is its place in {@link clothsOf}.
 */
export function booksOf({ tape, start, up, lean, jump, end, high: room, labels }) {
  const row = bookTapes()[tape],
    stand = row
      .filter(({ x0, x1, high }) => high && x0 >= start - 1e-6 && x1 <= start + end + 1e-6)
      .map(({ x0, x1, high, cloth, label, print }) => {
        const isLeaning = lean > 0 && x0 - start >= up - 1e-6;
        return {
          ...{ x: x0 - start + (isLeaning ? jump : 0), y: 0, wide: x1 - x0, high: Math.min(high, room), lean: isLeaning ? lean : 0 },
          ...{ lies: false, cloth, labelled: label < labels, print },
        };
      });
  const lying = Array.from({ length: Math.max(0, -lean) }, (_, i) => {
    const { cloth, print } = row[i * 3];
    return { ...{ x: end + 0.006, y: i * LYING, wide: jump, high: LYING, lean: 0, lies: true, cloth, labelled: false, print } };
  });
  return [...stand, ...lying];
}
