/**
 * Goods told and not drawn: a shelf that is asked for its goods by a room that has a painter for them (`rendering/props/goods-stock.js`) says what stands in each of its rows, and the
 * painter draws all rows of the room at once. Without a painter a shelf draws its goods itself, as anything else is drawn.
 *
 * ```js
 * import { Matrix4 } from 'three';
 * import { GeometryBuilder } from 'roamwright';
 * import { gatherStock, tellRow } from 'roamwright/geometry/props/stock-rows.js';
 *
 * const builders = gatherStock({ cloth: new GeometryBuilder(), metal: new GeometryBuilder() });
 * tellRow(builders, { at: new Matrix4().makeTranslation(0, 1.2, 0) }, { form: 'jar', label: 'honey', size: [0.08, 0.12, 0.08], count: [9, 1, 3] });
 * builders.stock; // one row of nine jars, three deep
 * ```
 *
 * @level part
 * @need many goods in a shop or a store without a mesh for each
 * @module
 */
import { Matrix4 } from 'three';
import { builderOf } from './craft.js';
import { STOCK_FORMS } from './stock-forms.js';

/**
 * Goods of one kind, side by side, over and behind each other.
 *
 * @typedef {object} StockRow
 * @property {Matrix4} matrix Its frame: the middle of its front at the foot; x along it, y up it, z to whoever stands before it.
 * @property {string} form One of `STOCK_FORMS`.
 * @property {string | null} label What its label is called in the painter's sheet, or null for none: it is then of its own colour.
 * @property {number[]} size `[wide, high, deep]` of one good, metres.
 * @property {number[]} count How many `[side by side, over each other, one behind the other]`.
 * @property {number} gap Metres from one to the next.
 * @property {number} color The good's own colour, 0xrrggbb, where no label covers it; `lid` that of its lid.
 * @property {number} lid
 * @property {number} full The share of the front places that are filled.
 * @property {number} gloss How smooth it is, 0 to 1.
 * @property {number} lit How much light of its own the case it stands in throws on it, beside the room's.
 * @property {number} seed
 * @property {import('./shelved-books.js').ShelvedBooks} [books] For a shelf of books ({@link tellBooks}): which they are; `colors`, those of their covers, and `size` with how deep they are are told beside them.
 */

const PLAIN = { label: null, count: [1, 1, 1], gap: 0.006, color: 0xe8e4da, lid: 0xc9cccd, full: 1, gloss: 0.5, lit: 0, seed: 1 };

/**
 * Makes a table of builders one that rows of goods are told to. The list is no builder, and whoever goes through the builders does not meet it.
 *
 * @template {object} T
 * @param {T} builders By stuff.
 * @returns {T & { stock: StockRow[] }} The same.
 */
export function gatherStock(builders) {
  return Object.defineProperty(builders, 'stock', { value: [], configurable: true });
}

/**
 * Tells of a row of goods.
 *
 * @param {object} into A table of builders that {@link gatherStock} made ready.
 * @param {{ at?: Matrix4 | null }} own What the part was told: the frame it stands in.
 * @param {Partial<StockRow> & { form: string, size: number[], place?: Matrix4 }} row `place` is where it stands in that frame.
 * @returns {StockRow} As it was noted.
 */
export function tellRow(into, { at }, { place, ...row }) {
  if (!STOCK_FORMS[row.form]) throw new Error(`Goods have no form "${row.form}". The forms are ${Object.keys(STOCK_FORMS).join(', ')}.`);
  return note(into, { at, place }, row);
}

/**
 * Tells of a shelf of books, each unlike the next.
 *
 * @param {object} into A table of builders that {@link gatherStock} made ready.
 * @param {{ at?: Matrix4 | null }} own What the part was told: the frame it stands in.
 * @param {object} row
 * @param {import('./shelved-books.js').ShelvedBooks} row.books As `shelveBooks` gives them.
 * @param {number} row.deep How far they reach back, metres.
 * @param {number[]} [row.colors] Those of their covers, 0xrrggbb.
 * @param {Matrix4} [row.place] Where their left end stands in that frame, their backs to +z.
 * @param {number} [row.gloss=0.3] How smooth their covers are, and @param {number} [row.lit] how much light of its own the case throws on them.
 * @returns {StockRow} As it was noted.
 */
export function tellBooks(into, { at }, { books, deep, place, gloss = 0.3, ...row }) {
  const middle = new Matrix4().makeTranslation(books.wide / 2, 0, 0);
  if (place) middle.premultiply(place);
  return note(into, { at, place: middle }, { ...row, books, gloss, form: 'books', size: [books.wide, books.high, deep], gap: 0 });
}

function note(into, { at, place }, row) {
  const matrix = new Matrix4(),
    { M } = builderOf(into, 'cloth');
  for (const frame of [M, at, place]) if (frame) matrix.multiply(frame);
  const told = { ...PLAIN, matrix };
  for (const [word, value] of Object.entries(row)) if (value !== undefined) told[word] = value;
  into.stock.push(told);
  return told;
}
