/**
 * Where a world tells the engine of its own kinds, once: a tool, a house, a machine, a people, a creature, a movement. The engine's own kinds stand as tables in
 * the modules that build them and are not told here, so that a page loads only those it uses; whoever reads a kind asks for both at once.
 *
 * A row may hold functions, which cannot be sent to a worker. So write a world's kinds in one module of its own that the page and its
 * workers both import; then only names go from one to the other.
 *
 * Two worlds on one page keep a list each (`createKindList`) and hand it to what they build. A world by itself needs none.
 *
 * ```js
 * defineKind('tool', 'sledge', { title: 'Sledge', recipe: { ...TOOLS.hammer.recipe, head: { ...TOOLS.hammer.recipe.head, size: 1.6 } } });
 * ```
 *
 * @level part
 * @need to tell the engine of a kind of my own, once
 * @module
 */
import { nearestWord } from './nearest-word.js';

const FAMILIES = Object.freeze([
  'tool',
  'thing',
  'house',
  'people',
  'garment',
  'garb',
  'creature',
  'vehicle',
  'cart',
  'ship',
  'machine',
  'movement',
]);

/**
 * The kinds of one world: rows by name, for each family.
 * @typedef {Map<string, Map<string, { row: object, replace: boolean }>>} KindList
 */

/**
 * An empty list of kinds, for a world that shares its page with another.
 * @returns {KindList} The list, to be handed on as `list`.
 */
export const createKindList = () => new Map(FAMILIES.map(family => [family, new Map()]));

const THE_WORLDS = createKindList();

// A family's rows laid over another list's: what is told goes into these alone, and what is told below meanwhile is found too.
class RowsOver extends Map {
  constructor(below) {
    super();
    this.below = below;
  }
  has(name) {
    return super.has(name) || this.below.has(name);
  }
  get(name) {
    return super.has(name) ? super.get(name) : this.below.get(name);
  }
  keys() {
    return new Map(this).keys();
  }
  *[Symbol.iterator]() {
    for (const entry of this.below) if (!super.has(entry[0])) yield entry;
    yield* super.entries();
  }
}

/**
 * A list laid over another: it has all kinds of that one, and what is told in it is known to whoever is handed it and to nobody else. For
 * kinds that are made for one use, such as a single person's own.
 * @param {KindList} [list] The list beneath, a world's own where a page has more than one world.
 * @returns {KindList}
 */
export const kindListOver = (list = THE_WORLDS) => new Map([...list].map(([family, rows]) => [family, new RowsOver(rows)]));

// A kind of the world's own beside the engine's table: refused if it has the name of one there and does not say that it replaces it.
function ownRow(family, name, { row, replace }, builtIn) {
  if (Object.hasOwn(builtIn, name) && !replace)
    throw new Error(`The engine has a ${family} "${name}" of its own. To put another in its place, say { replace: true }`);
  return row;
}

function rowsOf(list, family) {
  const rows = list.get(family);
  if (!rows) throw new Error(`There is no family "${family}". Did you mean "${nearestWord(family, FAMILIES)}"?`);
  return rows;
}

/**
 * Tells the engine of a kind. Its name is new in its family, or it is said that the row stands in place of the one there was. The same row
 * again is no fault: two modules that need a kind may each tell it.
 *
 * @param {'tool' | 'thing' | 'house' | 'people' | 'garment' | 'garb' | 'creature' | 'vehicle' | 'cart' | 'ship' | 'movement'} family What sort of
 *   thing it is; a `cart` is one that sells in a street, a `garb` is a kind of clothes, what somebody wears together.
 * @param {string} name What it is called by, wherever such a thing is placed.
 * @param {object} row What it is.
 * @param {object} [options]
 * @param {boolean} [options.replace=false] It takes the place of a kind of that name, the engine's own or one told before.
 * @param {KindList} [options.list] The world's own list, where a page has more than one world.
 */
export function defineKind(family, name, row, { replace = false, list = THE_WORLDS } = {}) {
  const rows = rowsOf(list, family);
  if (rows.has(name) && !replace && rows.get(name).row !== row)
    throw new Error(`The ${family} "${name}" is told already. To put another in its place, say { replace: true }`);
  rows.set(name, { row, replace });
}

/**
 * All kinds of a family by name, the engine's first: for a search, a list to choose from, a check.
 *
 * @param {string} family As `defineKind` takes it.
 * @param {object} [options]
 * @param {Object<string, object>} [options.builtIn] The engine's own table of that family.
 * @param {KindList} [options.list] The world's own list, where a page has more than one world.
 * @returns {Object<string, object>} A table of its own; the rows in it are shared.
 */
export function kindsOf(family, { builtIn = {}, list = THE_WORLDS } = {}) {
  const all = { ...builtIn };
  for (const [name, told] of rowsOf(list, family)) all[name] = ownRow(family, name, told, builtIn);
  return all;
}

/**
 * What a world told of a name, for one who has the engine's own kinds in a table of another shape.
 *
 * @param {string} family As `defineKind` takes it.
 * @param {string} name The kind's name.
 * @param {KindList} [list] The world's own list, where a page has more than one world.
 * @returns {object | undefined} Its row; none if the world told none.
 */
export const toldKind = (family, name, list = THE_WORLDS) => rowsOf(list, family).get(name)?.row;

/**
 * One kind by its name: the world's own, or the engine's.
 *
 * @param {string} family As `defineKind` takes it.
 * @param {string} name The kind's name; one that is not known is refused, and the nearest that is known is named.
 * @param {object} [options] As `kindsOf` takes them.
 * @param {Object<string, object>} [options.builtIn] The engine's own table of that family.
 * @param {KindList} [options.list] The world's own list, where a page has more than one world.
 * @returns {object} Its row.
 */
export function kindOf(family, name, { builtIn = {}, list = THE_WORLDS } = {}) {
  const rows = rowsOf(list, family),
    told = rows.get(name);
  if (told) return ownRow(family, name, told, builtIn);
  if (Object.hasOwn(builtIn, name)) return builtIn[name];
  const nearest = nearestWord(name, [...Object.keys(builtIn), ...rows.keys()]);
  throw new Error(`There is no ${family} "${name}". ${nearest ? `Did you mean "${nearest}"?` : 'None is told yet.'}`);
}

/**
 * Places many things from their rows, a street's houses or a crowd's people, so that one bad row costs that one thing and not the land.
 * What was wrong is said as an error in the console, once for each different fault, where a page's checks find it.
 *
 * @param {string} what What they are, for the message: `'houses of the harbour'`.
 * @param {Iterable<object>} rows The rows.
 * @param {(row: object, index: number) => void} place Builds one; what it throws leaves that one out. It looks up its kind before
 *   it writes, so that no half of a thing is left.
 * @param {(message: string) => void} [say] Told of each fault, in place of the console: a check may throw.
 * @returns {number} How many were left out.
 */
export function placeEach(what, rows, place, say = message => console.error(message)) {
  const faults = new Map();
  let index = 0,
    leftOut = 0;
  for (const row of rows) {
    try {
      place(row, index);
    } catch (error) {
      const at = faults.get(error.message) ?? [];
      faults.set(error.message, at);
      at.push(index);
      leftOut++;
    }
    index++;
  }
  for (const [message, at] of faults)
    say(`${what}: ${at.length} left out (row ${at.slice(0, 5).join(', ')}${at.length > 5 ? ' ...' : ''}). ${message}`);
  return leftOut;
}
