// The books of a shelf: each unlike the next, all on their board, told in a few numbers and the same wherever they are drawn.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GB } from '../geometry/builder/builder.js';
import { GOODS, shelfGoods } from '../geometry/props/goods-shelves.js';
import { BOOK_CLOTHS, BOOK_TAPES, booksOf, bookTapes, clothsOf, shelveBooks } from '../geometry/props/shelved-books.js';
import { gatherStock } from '../geometry/props/stock-rows.js';
import { createBookRows } from '../rendering/props/book-rows.js';

const shelves = Array.from({ length: 400 }, (_, i) => shelveBooks({ wide: 0.86, high: 0.29, labels: 0.8, seed: i + 1 }));

test('no book stands over the end of its shelf, through the board above or in its neighbour, whether it stands, leans or lies', () => {
  for (const shelf of shelves) {
    const books = booksOf(shelf);
    assert.ok(books.length > 8);
    for (const { x, wide, high, lean, y } of books) {
      assert.ok(x - lean * high >= -1e-6 && x + wide <= 0.86 + 1e-6);
      assert.ok(y + high <= 0.29 + 1e-6);
    }
    const standing = books.filter(({ lies }) => !lies);
    standing.slice(1).forEach((book, i) => {
      const before = standing[i];
      assert.ok(book.x >= before.x + before.wide - 1e-6, 'their feet');
      if (book.lean === before.lean) return;
      const up = Math.min(book.high, before.high); // where a leaning one comes nearest to the last that stands
      assert.ok(book.x - book.lean * up >= before.x + before.wide - 1e-6, 'and their heads');
    });
  }
});

test('shelves of every sort: some full, some with a leaning end, a pile or a bookend; heights, colours and labels go up and down', () => {
  const kinds = { lean: 0, pile: 0, held: 0, plain: 0 },
    all = shelves.flatMap(booksOf);
  for (const { lean, held } of shelves) kinds[lean > 0 ? 'lean' : lean < 0 ? 'pile' : held ? 'held' : 'plain']++;
  for (const [kind, many] of Object.entries(kinds)) assert.ok(many > 15, `${many} of the kind ${kind}`);
  const heights = all.filter(({ lies }) => !lies).map(({ high }) => high);
  assert.ok(Math.max(...heights) - Math.min(...heights) > 0.08);
  assert.equal(new Set(all.map(({ cloth }) => cloth)).size, BOOK_TAPES.cloths);
  const labelled = all.filter(each => each.labelled).length / all.length;
  assert.ok(labelled > 0.72 && labelled < 0.86, `${labelled} have a label`);
  assert.equal(booksOf(shelveBooks({ wide: 0.8 })).filter(each => each.labelled).length, 0);
  assert.throws(() => shelveBooks({ wide: 3 }), /1.3 m/);
});

test('its covers have the colours it is told, a good third of them pale unless told', () => {
  const pale = clothsOf().filter(([r, g, b]) => 0.3 * r + 0.6 * g + 0.1 * b > 0.45).length / BOOK_TAPES.cloths;
  assert.ok(pale > 0.25 && pale < 0.5, `${pale} are pale`);
  for (const [r, g, b] of clothsOf([0xff0000])) assert.ok(r > 0.8 && g < 1e-6 && b < 1e-6);
});

test('a painter of goods is told a shelf in one row, and what the card reads finds every book of the long rows', () => {
  const told = gatherStock(new GB());
  shelfGoods(told, { wide: 0.9, high: 0.33, deep: 0.25, goods: 'books', labels: 1, full: 1 });
  assert.equal(told.stock.length, 1);
  shelfGoods(told, { wide: 6, high: 0.33, deep: 0.25, goods: 'books', full: 1 });
  assert.ok(told.stock.length > 5 && told.stock.length < 9);
  const drawn = new GB();
  shelfGoods(drawn, { wide: 0.9, high: 0.33, deep: 0.25, goods: 'books', labels: 1, full: 1 });
  assert.ok(drawn.parts(false).position.length > 1500);
  assert.equal(GOODS.files.form, 'file');

  const painter = createBookRows(),
    { uBookEnds, uBookRows } = painter.uniforms,
    bin = BOOK_TAPES.long / BOOK_TAPES.bins;
  bookTapes().forEach((books, tape) =>
    books.forEach(({ x0, x1 }, n) => {
      const x = (x0 + x1) / 2;
      if (x >= BOOK_TAPES.long) return;
      const at = (tape * BOOK_TAPES.bins + Math.floor(x / bin)) * 4,
        [first, ends] = uBookEnds.value.image.data.subarray(at, at + 2),
        found = first + ((x / bin) % 1 >= ends / 254 ? 1 : 0);
      assert.equal(found, n);
      assert.ok(Math.abs(uBookRows.value.image.data[(tape * 256 + n) * 4] - x0) < 1e-6);
    }),
  );
  const [one, other] = [undefined, [0x123456]].map(
    colors => painter.valuesOf({ books: shelves[0], colors, deep: 0.17, gloss: 0.3 }).kind[1],
  );
  assert.notEqual(one, other);
  assert.equal(painter.valuesOf({ books: shelves[1], colors: BOOK_CLOTHS, deep: 0.17, gloss: 0.3 }).kind[1], one);
  painter.dispose();
});

test('a reference shelf holds a few thick works, each of many volumes', () => {
  const [works, books] = [true, false].map(isBound =>
    Array.from({ length: 200 }, (_, i) => booksOf(shelveBooks({ wide: 1.2, isBound, isLast: false, seed: i + 1 }))),
  );
  const mean = (shelves, of) => shelves.reduce((sum, shelf) => sum + of(shelf), 0) / shelves.length,
    alike = shelf =>
      shelf.slice(1).filter((book, i) => book.cloth === shelf[i].cloth && book.print === shelf[i].print).length / shelf.length;
  assert.ok(mean(works, alike) > 0.7 && mean(books, alike) < 0.25);
  assert.ok(mean(works, shelf => shelf[1].wide) > 0.035 && mean(books, shelf => shelf[1].wide) < 0.026);
});
